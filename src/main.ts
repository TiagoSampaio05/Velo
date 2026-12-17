import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-600.css'
import '@fontsource/dm-sans/latin-700.css'
import '@fontsource/dm-sans/latin-800.css'
import '@fontsource/dm-mono/latin-400.css'
import '@fontsource/dm-mono/latin-500.css'
import './styles.css'
import { mountShell, navigate, register } from './ui/app'
import { installErrorReporting } from './ui/errors'
import { calibration } from './ui/screens/calibration'
import { home } from './ui/screens/home'
import { newAnalysis } from './ui/screens/newAnalysis'
import { placeholder } from './ui/screens/placeholder'
import { processing } from './ui/screens/processing'
import { results } from './ui/screens/results'

installErrorReporting()
register('home', home)
register('new', newAnalysis)
register('calibration', calibration)
register('processing', processing)
register('results', results)
register('sprint', placeholder('Sprint', 'Marca a passagem em cada cone para medir os parciais.'))
register('history', placeholder('Histórico', 'A evolução é mais importante do que um resultado isolado.'))
register('settings', placeholder('Definições', 'Configura a medição para o teu equipamento.'))

mountShell(document.querySelector<HTMLDivElement>('#app')!)
void navigate('home')
