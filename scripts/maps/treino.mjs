// Sala de treino: alvos parados (alguns com armadura 100) em várias distâncias e alturas, um bloco de cobertura e
// plataformas, para testar as armas dos dois atos.
import { createMap } from './lib.mjs';

export default function treino() {
  const m = createMap('training', 60, 24, { doubleJump: true });
  m.solid(0, 22, 60, 2).solid(30, 19, 2, 3);
  m.beam(6, 12, 6).beam(8, 18, 6).beam(20, 15, 6).beam(28, 10, 8).beam(34, 18, 6).beam(44, 14, 6);
  m.spawn('start', 3, 21);
  m.enemy('dummy', 14, 21).enemy('dummy-armor', 24, 21).enemy('dummy', 40, 21).enemy('dummy', 52, 21);
  m.enemy('dummy', 22, 14).enemy('dummy-armor', 46, 13).enemy('dummy', 31, 9);
  return m.write();
}
