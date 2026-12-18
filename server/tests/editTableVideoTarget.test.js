import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import ffmpeg from 'ffmpeg-static';
import { createEditTableMayaReference } from '../routes/edits/subrouters/editTableMayaBridge.js';
import { videoSegments, videoTarget } from '../../src/features/ZeroEdits/views/edit-table/videoTarget.ts';
import { computeTimelineLayout, applyMayaVideoClip } from '../../src/features/ZeroEdits/views/edit-table/editTableTypes.ts';

test('middle shot starts at cut, respects playback speed and leaves neighbors alone', () => {
  const clips = [[0,1],[3,5],[6,6.06]].map(([rawStart,rawEnd],i) => ({
    id:String(i), rawStart, rawEnd, enabled:true, playbackRate:i===1?2:1,
  }));
  const {activeClips,totalEditDuration} = computeTimelineLayout(clips);
  const target = videoTarget(null, activeClips[1], 1.7, totalEditDuration, 5);
  assert.deepEqual(target,{start:1,end:2,outputSeconds:5,truncated:false});
  assert.deepEqual(videoSegments(activeClips,1,2),[{startSec:3,endSec:5,playbackRate:2}]);
  const edited = applyMayaVideoClip(clips,1,2,'generated','Background');
  assert.deepEqual(edited.map(c=>c.aiVideoUrl),[undefined,'generated',undefined]);
  assert.deepEqual(videoSegments(activeClips,0.8,1.4),[
    {startSec:0.8,endSec:1,playbackRate:1},{startSec:3,endSec:3.8,playbackRate:2}
  ]);
});

test('short Maya reference freezes the selected shot without borrowing either neighbor',async t=>{
  const root=mkdtempSync(path.join(os.tmpdir(),'maya-check-'));
  const prior=process.env.REELS_FFMPEG_PATH;
  process.env.REELS_FFMPEG_PATH=ffmpeg;
  t.after(()=>{
    if(prior)process.env.REELS_FFMPEG_PATH=prior;
    else delete process.env.REELS_FFMPEG_PATH;
    rmSync(root,{recursive:true,force:true});
  });
  mkdirSync(path.join(root,'test'));
  const run=(...args)=>execFileSync(ffmpeg,['-loglevel','error',...args]);
  run(...['red','lime','blue'].flatMap(c=>['-f','lavfi','-i','color='+c+':s=160x90:r=30:d=1']),
    '-filter_complex','[0:v][1:v][2:v]concat=n=3:v=1:a=0','-c:v','libx264',path.join(root,'test','raw_video.mp4'));
  const ref=path.join(root,'ref.mp4');
  await createEditTableMayaReference(root)({runId:'test',segments:[{startSec:1,endSec:2,playbackRate:1}]},'test',{
    uploadMotionBuffer: async buf=>{writeFileSync(ref,buf);return {};}
  });
  const rgb=run('-i',ref,'-vf','scale=1:1','-pix_fmt','rgb24','-f','rawvideo','pipe:1');
  assert.ok(rgb.length>=44*3);
  for(let i=0;i<rgb.length;i+=3)assert.ok(rgb[i]<10 && rgb[i+1]>240 && rgb[i+2]<10);
});
