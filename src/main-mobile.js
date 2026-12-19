import { initWoodSudoku } from './app.js';

// ?mode=pc 파라미터로 접근하면 PC 전용 화면으로 자동 전환
if (new URLSearchParams(window.location.search).get('mode') === 'pc') {
  window.location.replace('./pc.html');
} else {
  initWoodSudoku('mobile');
}
