import { join } from 'node:path'
import { writeVideo } from './makeVideo'

/** Gera uma só vez o vídeo sintético (agachamento, 2 subidas de 50 cm) usado por todos os testes ponta a ponta. */
export default function globalSetup() {
  const { path } = writeVideo(join(import.meta.dirname, '.tmp'), 'agach', { name: 'e2e', compress: true })
  process.env.VELO_E2E_VIDEO = path
  // com 3 s parado antes e 3 s depois da série, para o corte automático
  process.env.VELO_E2E_VIDEO_PAD = writeVideo(join(import.meta.dirname, '.tmp'), 'agach', { name: 'e2e', compress: true }, { leadS: 3, tailS: 3 }).path
}
