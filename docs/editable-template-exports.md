# Editable template export rollout

## Default mode

The existing API still executes jobs locally. Redis, when reachable, shares status only. A restart loses queued work in this mode. The default is one active render per process, two pending or active per user, and 60 waiting jobs. Tune HYBRID_TEMPLATE_CONCURRENCY, HYBRID_TEMPLATE_MAX_PER_USER and HYBRID_TEMPLATE_MAX_QUEUE after measuring CPU, memory, wait time and render duration. Cloud Run temporary files consume instance memory. Limit instance request concurrency and upload sizes accordingly.

Run `node --test tests/hybridTemplateExport.test.mjs tests/hybridTemplateRedis.test.mjs`. The restart test requires TEST_TEMPLATE_REDIS_URL pointing at a disposable Redis instance. It writes to a unique test queue. Never point it at production.

## Staged BullMQ rollout

Use a staging API and worker running the same build. Configure both with the following settings.

| Variable | Setting |
| --- | --- |
| HYBRID_TEMPLATE_QUEUE | bullmq |
| REDIS_URL | Secret reference for a persistent Redis service with no eviction and BullMQ support |
| DISABLE_REDIS_QUEUES | Must not be 1. Check other queues before changing this global switch |
| HYBRID_TEMPLATE_SHARED_DIR | Same absolute path on both services, mounted to a private writable filesystem supporting rename and directory deletion |
| HYBRID_TEMPLATE_QUEUE_NAME | Unique per environment and shared between the API and worker |
| HYBRID_TEMPLATE_ROLE | api on the producer, worker on the consumer |
| HYBRID_TEMPLATE_CONCURRENCY | Start at 1 per worker |

Use a continuously running worker with CPU available outside requests. Keep worker ingress private. Configure shared output storage and the same auth, billing and renderer dependencies as the API. The local public directory fallback is disabled for distributed exports. Restrict access to Redis and the mount because job parameters and uploaded media are private. Clean up abandoned directories after confirming no queued or running job references them.

Check GET /api/hybrid-templates/queue-stats for backendMode, ready, activeCount and waitingCount. Ready indicates Redis connectivity only. Submit a two-photo and a ten-photo render, restart the producer before the worker consumes the jobs, then verify results through a different API instance. Verify MP4 playback, optional audio, refunds after encoder failures and overload responses. Repeat with concurrent users and compare median and p95 times and peak memory. Monitor stalled jobs and reconcile charges after abrupt worker loss. BullMQ recovery can repeat work and billing is not transactional with job submission.

Drain existing jobs before switching queue modes or rolling back. Keep the previous revision available until its exports finish. Do not mix job polling across different queue modes.
