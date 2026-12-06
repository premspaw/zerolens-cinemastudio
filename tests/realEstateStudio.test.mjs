import test from 'node:test';
import assert from 'node:assert/strict';
import { segmentDurations } from '../src/features/RealEstateStudio/realEstatePlanning.js';
import { collectWorkflowMedia, listEstateGallery } from '../src/features/RealEstateStudio/realEstateGallery.js';
import { resetPropertyKeyframe, stopWorkflowAtCheckpoint, updatePropertyAnalysis, waitForNextPoll } from '../src/features/RealEstateStudio/realEstateWorkflow.js';
import {
  planPropertyKeyframes,
  planPropertyShots,
  propertyKeyframeVideoInputs,
  PROPERTY_WALKTHROUGH,
  writePropertyShotPrompt,
} from '../src/features/RealEstateStudio/propertyFilmDirector.js';

test('plans every film duration within provider clip limits', () => {
  for (const engine of ['omni', 'magi', 'seedance']) {
    for (const target of [15, 20, 25, 30, 40, 60]) {
      const segments = segmentDurations(engine, target);
      const minClip = engine === 'omni' ? 3 : 4;
      const maxClip = engine === 'omni' ? 15 : 30;
      assert.equal(segments.reduce((sum, length) => sum + length, 0), target);
      assert.ok(segments.length > 0);
      assert.ok(segments.every((length) => length >= minClip && length <= maxClip));
    }
  }
});

test('uses 30 second clips for Magi and Seedance, 15 second clips for Omni', () => {
  assert.deepEqual(segmentDurations('magi', 30), [30]);
  assert.deepEqual(segmentDurations('seedance', 40), [30, 10]);
  assert.deepEqual(segmentDurations('omni', 30), [15, 15]);
  assert.deepEqual(segmentDurations('omni', 60), [15, 15, 15, 15]);
});

const plan = { id: 'plan', url: 'https://example.com/plan.png', type: 'application/pdf' };
const kitchen = { id: 'kitchen', url: 'https://example.com/kitchen.png', type: 'image/png' };
const property = {
  references: [plan, kitchen],
  analysis: {
    rooms: ['Living Room', 'Kitchen', 'Bedroom'],
    references: [
      { index: 0, type: 'floor plan', space: '' },
      { index: 1, type: 'property photograph', space: 'Kitchen' },
    ],
  },
  style: 'Preserve Existing Design',
  presenter: 'female',
  language: 'English',
};

test('confirmed room edits drive the plan and discard frames from the previous layout', () => {
  const project = {
    ...property,
    duration: 30,
    template: PROPERTY_WALKTHROUGH,
    segments: [{ room: 'Living Room' }],
    masterReference: { url: 'old-master.png' },
    keyframes: { raised: { url: 'old-raised.png' } },
  };
  const confirmed = updatePropertyAnalysis(project, {
    rooms: ['Bedroom', 'Kitchen'],
    entrancePositions: ['East entrance'],
    missingInformation: ['Ceiling height'],
  });
  const shots = planPropertyShots(confirmed);
  assert.equal(confirmed.analysisApproved, true);
  assert.equal(confirmed.masterReference, null);
  assert.deepEqual(confirmed.keyframes, {});
  assert.deepEqual(confirmed.segments, []);
  assert.equal(shots.at(-1).room, 'Bedroom');
  const specs = planPropertyKeyframes(confirmed, shots);
  assert.match(specs.get('entry').prompt, /Confirmed entrance: East entrance/);
  assert.match(writePropertyShotPrompt(shots.at(-1), confirmed), /Ceiling height/);
});

test('regenerating the master refreshes dependent views and keeps the real room photo', () => {
  const project = {
    ...property, analysisApproved: true, duration: 30, template: PROPERTY_WALKTHROUGH,
    analysis: { ...property.analysis, rooms: ['Kitchen'] },
    masterReference: { url: 'master.png' },
    keyframesApproved: true,
  };
  project.segments = planPropertyShots(project);
  project.keyframes = {
    hook: { url: 'hook.png' }, chalk: { url: 'chalk.png' }, raised: { url: 'raised.png' },
    entry: { url: 'entry.png' }, 'entry-end': { url: 'entry-end.png' },
    'room-1': kitchen, 'room-1-end': { url: 'room-end.png' },
  };
  assert.equal(resetPropertyKeyframe(project, 'room-1'), project);
  const revised = resetPropertyKeyframe(project, 'master');
  assert.equal(revised.masterReference, null);
  assert.equal(revised.keyframesApproved, false);
  assert.deepEqual(Object.keys(revised.keyframes), ['hook', 'chalk', 'room-1']);
  assert.equal(revised.keyframes['room-1'], kitchen);
});

test('keeps the 15-second cut to the realtor and construction reveal', () => {
  const shots = planPropertyShots({ ...property, duration: 15 });
  assert.deepEqual(shots.map(({ kind, duration }) => [kind, duration]), [['hook', 5], ['reveal', 10]]);
  assert.equal(shots[0].last, shots[1].first);
  assert.match(writePropertyShotPrompt(shots[0], property), /Want to see your future home\?/);
  assert.match(writePropertyShotPrompt(shots[1], property), /Exterior walls rise[\s\S]*Interior partitions rise[\s\S]*Floors and furnishings/);
});

test('expands the tour with duration and binds the supplied room photo as its keyframe', () => {
  for (const duration of [20, 25, 30, 35, 40, 60]) {
    const shots = planPropertyShots({ ...property, duration });
    assert.equal(shots.at(-1).start + shots.at(-1).duration, duration);
    assert.ok(shots.every((shot) => shot.duration >= 5 && shot.duration <= 10));
  }
  const shots = planPropertyShots({ ...property, duration: 35 });
  assert.deepEqual(shots.slice(2).map((shot) => shot.label), ['Through the entrance', 'Living Room', 'Kitchen', 'Bedroom']);
  const shortTour = planPropertyShots({ ...property, duration: 25 });
  assert.equal(shortTour.at(-1).source, kitchen);
  assert.equal(shortTour.at(-1).first, shots.find((shot) => shot.room === 'Kitchen').first);
  const frames = planPropertyKeyframes(property, shots);
  assert.equal(frames.get(shots.find((shot) => shot.room === 'Kitchen').first).source, kitchen);
  assert.ok(frames.get('raised').refs.includes('chalk'));
  assert.ok(frames.get('raised').refs.includes(plan));
});

test('uses the actual property for a photo-only film without a construction sequence', () => {
  const project = {
    ...property,
    duration: 15,
    presenter: 'none',
    references: [kitchen],
    analysis: { rooms: ['Kitchen'], references: [{ index: 0, type: 'property photograph', space: 'Kitchen' }] },
  };
  const shots = planPropertyShots(project);
  assert.ok(shots.every((shot) => ['property-hook', 'room'].includes(shot.kind)));
  assert.equal(planPropertyKeyframes(project, shots).get('property-hook').source, kitchen);
  assert.match(writePropertyShotPrompt(shots[0], project), /No dialogue/);
});

test('sends keyframes in the fields used by each video adapter', () => {
  assert.deepEqual(propertyKeyframeVideoInputs('magi', 'chalk', 'raised'), {
    mode: 'image_to_video', first_frame_image: 'chalk', last_frame_image: 'raised',
  });
  assert.deepEqual(propertyKeyframeVideoInputs('omni', 'chalk', 'raised'), {
    task: 'reference_to_video', image: 'chalk', lastFrameImage: 'raised',
  });
  assert.deepEqual(propertyKeyframeVideoInputs('seedance', 'kitchen'), { first_frame_url: 'kitchen' });
});

test('architectural walkthrough holds the finished aerial and budgets the rooms by duration', () => {
  const base = { ...property, template: PROPERTY_WALKTHROUGH, style: 'Minimalist Indian', videoEngine: 'vivix-w1.2' };
  assert.deepEqual(planPropertyShots({ ...base, duration: 15 }).map(({ kind }) => kind), ['hook', 'reveal']);
  for (const duration of [20, 25, 30, 35, 40, 60]) {
    const project = { ...base, duration };
    const shots = planPropertyShots(project);
    assert.equal(shots.at(-1).start + shots.at(-1).duration, duration);
    assert.ok(shots.every(({ duration }) => duration >= 5 && duration <= 15));
    assert.deepEqual(shots.slice(0, 3).map(({ kind }) => kind), ['hook', 'reveal', 'overview']);
    assert.equal(shots[2].first, shots[1].last);
    assert.ok(shots[2].still);
    assert.ok(shots.filter(({ kind }) => kind === 'room').every(({ first, last }) => first && last));
  }
  const shots = planPropertyShots({ ...base, duration: 25 });
  assert.equal(shots.at(-1).source, kitchen);
  const frames = planPropertyKeyframes(base, shots);
  assert.ok(frames.get(shots.at(-1).last).refs.includes('raised'));
  assert.match(writePropertyShotPrompt(shots[0], base), /No dialogue/);
  assert.match(writePropertyShotPrompt(shots.at(-1), base), /one continuous architectural take/);
});

test('five- and ten-second cuts use a single clip and only prepare the necessary frames', () => {
  for (const duration of [5, 10]) {
    const project = { ...property, duration, template: PROPERTY_WALKTHROUGH, presenter: 'none' };
    const shots = planPropertyShots(project);
    assert.deepEqual(shots.map(({ kind, start, duration: seconds }) => [kind, start, seconds]), [['reveal', 0, duration]]);
    const frames = planPropertyKeyframes(project, shots);
    assert.deepEqual([...frames.keys()], ['chalk', 'raised']);
    assert.equal(frames.get('chalk').refs[0], plan);
    assert.ok(frames.get('raised').refs.includes('chalk'));
    assert.match(writePropertyShotPrompt(shots[0], project), duration === 5 ? /4–5 s: Hold/ : /8–10 s: Hold/);

    const photoProject = { ...project, references: [kitchen], analysis: { rooms: ['Kitchen'] } };
    const photoShots = planPropertyShots(photoProject);
    assert.deepEqual(photoShots.map(({ kind, duration: seconds }) => [kind, seconds]), [['property-hook', duration]]);
    assert.equal(planPropertyKeyframes(photoProject, photoShots).get('property-hook').source, kitchen);
  }
});

test('binds direct first and last frame uploads without adding them to property analysis', () => {
  const firstImage = { ...kitchen, id: 'first-upload', name: 'first.png' };
  const lastImage = { ...kitchen, id: 'last-upload', name: 'last.png', url: 'https://example.com/kitchen-end.png' };
  const project = {
    ...property,
    template: PROPERTY_WALKTHROUGH,
    duration: 25,
    videoEngine: 'vivix-w1.2',
    shotControls: { 'room-1': { firstImage, lastImage } },
  };
  const shots = planPropertyShots(project);
  const shot = shots.at(-1);
  const frames = planPropertyKeyframes(project, shots);
  assert.equal(frames.get(shot.first).source, firstImage);
  assert.equal(frames.get(shot.last).source, lastImage);
  assert.deepEqual(project.references, [plan, kitchen]);
});

test('binds explicit interior images and uses camera references only in Vivix reference mode', () => {
  const motionReference = { url: 'https://example.com/motion.mp4', duration: 4 };
  const project = {
    ...property,
    template: PROPERTY_WALKTHROUGH,
    duration: 25,
    videoEngine: 'vivix-w1.2',
    shotControls: { 'room-1': { mode: 'references', firstImageId: kitchen.id, motionReference } },
  };
  const shot = planPropertyShots(project).at(-1);
  assert.equal(shot.mode, 'references');
  assert.equal(shot.source, kitchen);
  assert.equal(shot.last, undefined);
  assert.equal(shot.motionReference, motionReference);
  assert.match(writePropertyShotPrompt(shot, project), /Copy only the stabilized camera path and pace from reference video 1/);
  const other = planPropertyShots({ ...project, videoEngine: 'omni' }).at(-1);
  assert.equal(other.mode, 'keyframes');
  assert.ok(other.last);
  assert.equal(other.motionReference, undefined);
});

test('pause interrupts polling and preserves all accepted job checkpoints', async () => {
  const controller = new AbortController();
  const waiting = waitForNextPoll(controller.signal, 5000);
  controller.abort();
  await assert.rejects(waiting, { name: 'AbortError' });
  const workflow = { phase: 'video', id: 'film', segments: [{ url: 'ready.mp4' }, { jobId: 'pending' }] };
  const paused = stopWorkflowAtCheckpoint(workflow, controller.signal.reason, true, 1);
  assert.equal(paused.status, 'paused');
  assert.equal(paused.segments, workflow.segments);
});

test('a terminal video failure only resets the unfinished clip', () => {
  const workflow = { phase: 'video', id: 'film', keyframes: { hook: plan }, segments: [{ url: 'ready.mp4' }, { jobId: 'failed' }] };
  const error = Object.assign(new Error('Provider failed'), { terminalJob: true });
  const checkpoint = stopWorkflowAtCheckpoint(workflow, error, false, 1);
  assert.equal(checkpoint.status, 'failed');
  assert.equal(checkpoint.id, workflow.id);
  assert.equal(checkpoint.keyframes, workflow.keyframes);
  assert.equal(checkpoint.segments[0], workflow.segments[0]);
  assert.equal(checkpoint.segments[1].jobId, null);
  assert.equal(checkpoint.segments[1].attempt, 1);
  assert.equal(workflow.segments[1].jobId, 'failed');
  const exportWorkflow = { ...workflow, phase: 'assembly', assemblyTaskId: 'expired' };
  const retry = stopWorkflowAtCheckpoint(exportWorkflow, error, false, -1);
  assert.equal(retry.assemblyTaskId, null);
  assert.equal(retry.assemblyAttempt, 1);
  assert.equal(retry.segments, exportWorkflow.segments);
});

test('gallery keeps generated images, completed clips, and legacy film links', () => {
  const workflow = {
    id: 'film', duration: 15, filmUrl: 'film.mp4',
    keyframes: { raised: { id: 'raised', name: 'Raised walls', url: 'raised.png', role: 'generated' }, room: kitchen },
    segments: [{ url: 'clip.mp4', label: 'Walls rise', duration: 10 }, { url: 'raised.png', still: true }],
  };
  const archived = { id: workflow.id, assets: collectWorkflowMedia(workflow) };
  const items = listEstateGallery(workflow, [archived, { id: 'prior', url: 'prior.mp4', duration: 20 }]);
  assert.deepEqual(items.map(({ kind, url }) => [kind, url]), [
    ['films', 'film.mp4'], ['clips', 'clip.mp4'], ['images', 'raised.png'], ['films', 'prior.mp4'],
  ]);
});
