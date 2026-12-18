import { isConnectionProblem, loadWithRetry } from './connection';

const offline = () => Object.assign(new Error('Network Error'), { isConnectionError: true, response: { status: 0 } });
const notFound = () => Object.assign(new Error('Not found'), { response: { status: 404, data: { error: 'RSVP page not found.' } } });

test('only a missing answer or a busy gateway counts as a connection problem', () => {
  expect(isConnectionProblem(offline())).toBe(true);
  expect(isConnectionProblem({ response: { status: 503 } })).toBe(true);
  expect(isConnectionProblem(notFound())).toBe(false);
  expect(isConnectionProblem({ response: { status: 429 } })).toBe(false);
  expect(isConnectionProblem(new Error('plain'))).toBe(false);
});

test('a slow connection is tried again until it answers', async () => {
  let calls = 0;
  const load = jest.fn(async () => { calls += 1; if (calls < 3) throw offline(); return 'ok'; });
  const onRetry = jest.fn();
  await expect(loadWithRetry(load, { delays: [1, 1], onRetry })).resolves.toBe('ok');
  expect(load).toHaveBeenCalledTimes(3);
  expect(onRetry).toHaveBeenCalledTimes(2);
});

test('gives up after the last try, and never retries a real answer like "not found"', async () => {
  const always = jest.fn(async () => { throw offline(); });
  await expect(loadWithRetry(always, { delays: [1, 1] })).rejects.toMatchObject({ isConnectionError: true });
  expect(always).toHaveBeenCalledTimes(3);

  const missing = jest.fn(async () => { throw notFound(); });
  await expect(loadWithRetry(missing, { delays: [1, 1] })).rejects.toMatchObject({ response: { status: 404 } });
  expect(missing).toHaveBeenCalledTimes(1);
});
