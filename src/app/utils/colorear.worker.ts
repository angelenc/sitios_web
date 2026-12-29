/// <reference lib="webworker" />
import { medirLuzDePixeles } from './colorear';

addEventListener('message', ({ data }) => {
  const { id, ...pixeles } = data;
  let luz = null;
  try {
    luz = medirLuzDePixeles(pixeles);
  } catch (e) {
    console.error('No se pudo medir la luz', e);
  }
  postMessage({ id, luz });
});
