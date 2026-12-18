import { join } from 'node:path'
import { FRONT_VARIANTS } from '../synthetic/render'
import { writeVideo } from './makeVideo'

/** Gera uma só vez o vídeo sintético (agachamento, 2 subidas de 50 cm) usado por todos os testes ponta a ponta. */
export default function globalSetup() {
  const { path } = writeVideo(join(import.meta.dirname, '.tmp'), 'agach', { name: 'e2e', compress: true })
  process.env.VELO_E2E_VIDEO = path
  // com 3 s parado antes e 3 s depois da série, para o corte automático
  process.env.VELO_E2E_VIDEO_PAD = writeVideo(join(import.meta.dirname, '.tmp'), 'agach', { name: 'e2e', compress: true }, { leadS: 3, tailS: 3 }).path
  // com tirar a barra dos suportes (15 cm de subida, passa o mínimo) e pousar no fim
  process.env.VELO_E2E_VIDEO_RACK = writeVideo(join(import.meta.dirname, '.tmp'), 'supino', { name: 'e2e rack', compress: true, unrack: true, rackEnd: true, big: true }).path
  // meio agachamento: 2 subidas de 35 cm
  process.env.VELO_E2E_VIDEO_HALF = writeVideo(join(import.meta.dirname, '.tmp'), 'meioAgach', { name: 'e2e half', compress: true }).path
  // vista de frente: dois discos de perfil, com inclinação de ±3 cm
  process.env.VELO_E2E_VIDEO_FRONT = writeVideo(join(import.meta.dirname, '.tmp'), 'agach', { ...FRONT_VARIANTS[1]!, compress: true }).path
  // 3840×2160 (o clip 4:3 ampliado a 2880×2160 com barras), para o aviso de 4K e a medição do tempo
  process.env.VELO_E2E_VIDEO_4K = writeVideo(join(import.meta.dirname, '.tmp'), 'agach', { name: 'e2e 4k', compress: true }, { leadS: 0, tailS: 0, uhd: true }).path
}
