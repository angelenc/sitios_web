/// <reference lib="webworker" />
import { medirLuzDePixeles } from './colorear';

addEventListener('message', ({ data }) => {
  let luz = null;
  try {
    luz = medirLuzDePixeles(data);
  } catch (e) {
    console.error('No se pudo medir la luz', e);
  }
  postMessage(luz);
});
