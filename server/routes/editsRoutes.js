import express from 'express';
import createPipelineBRouter from '../pipeline-b/pipelineBRouter.js';
import { createEditsContext } from './edits/shared/editsContext.js';
import { createScriptTrainingStore } from './edits/shared/scriptTrainingStore.js';
import { createReelsLibraryRouter } from './edits/subrouters/reelsLibraryRouter.js';
import { createScriptTrainingRouter } from './edits/subrouters/scriptTrainingRouter.js';
import { createScriptBrainRouter } from './edits/subrouters/scriptBrainRouter.js';
import { createSparkCodeRouter } from './edits/subrouters/sparkCodeRouter.js';
import { createSfxAudioRouter } from './edits/subrouters/sfxAudioRouter.js';
import { createRenderExportRouter } from './edits/subrouters/renderExportRouter.js';
import { createRecreateSceneRouter } from './edits/subrouters/recreateSceneRouter.js';
import { createTemplateHouseRouter } from './edits/subrouters/templateHouseRouter.js';
import { createCapsuleMotionRouter } from './edits/subrouters/capsuleMotionRouter.js';
import { createEditTableRouter } from './edits/subrouters/editTableRouter.js';

export default function createEditsRouter(deps = {}) {
  const router = express.Router();
  const ctx = createEditsContext(router, deps);
  const trainingStore = createScriptTrainingStore(ctx);

  router.use(createReelsLibraryRouter(ctx));
  router.use(createScriptTrainingRouter(ctx, trainingStore));
  router.use(createScriptBrainRouter(ctx, trainingStore));
  router.use(createSparkCodeRouter(ctx));
  router.use(createSfxAudioRouter(ctx));
  router.use(createRenderExportRouter(ctx));
  router.use('/pipeline-b', createPipelineBRouter(deps));
  router.use(createRecreateSceneRouter(ctx));
  router.use(createTemplateHouseRouter(ctx));
  router.use(createCapsuleMotionRouter(deps));
  router.use(createEditTableRouter(ctx));

  return router;
}
