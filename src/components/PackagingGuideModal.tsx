import {X} from 'lucide-react';
import {t} from '../i18n/dictionaries';
import type {Locale} from '../i18n/types';

interface PackagingGuideModalProps {
  locale: Locale;
  isOpen: boolean;
  onClose: () => void;
}

export function PackagingGuideModal({
  locale,
  isOpen,
  onClose,
}: PackagingGuideModalProps) {
  if (!isOpen) return null;

  const isPt = locale === 'pt-BR';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 className="text-sm font-bold text-slate-900">
            {t(locale, 'packagingModalTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs text-slate-700 leading-relaxed">
          <section className="space-y-1.5">
            <h3 className="font-semibold text-slate-900">
              {isPt
                ? '1. Build 100% Offline (Navegador Local)'
                : '1. 100% Offline Web Bundle'}
            </h3>
            <p>
              {isPt
                ? 'Todas as fontes (@fontsource), ícones e geradores de PDF/PPTX são compilados localmente em dist/ sem nenhuma chamada externa.'
                : 'All fonts (@fontsource), icons, and PDF/PPTX generators compile into dist/ with zero runtime network requests.'}
            </p>
            <pre className="p-3 rounded-md bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto">
{`npm install
npm run build
# Output static offline bundle -> ./dist/`}
            </pre>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-semibold text-slate-900">
              {isPt
                ? '2. Empacotamento Recomendado: Tauri v2 (Windows .exe leve ~8 MB)'
                : '2. Recommended Wrapper: Tauri v2 (Lightweight Windows .exe ~8 MB)'}
            </h3>
            <p>
              {isPt
                ? 'Requer Rust + WebView2 (nativo no Windows 10/11). Aponte frontendDist para "../dist":'
                : 'Requires Rust + Windows WebView2 (built into Windows 10/11). Point frontendDist to "../dist":'}
            </p>
            <pre className="p-3 rounded-md bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto">
{`npm install -D @tauri-apps/cli
npx tauri init --app-name "GanttStudio Local" --window-title "GanttStudio Local" --frontend-dist "../dist" --dev-url "http://localhost:3000"
npx tauri build
# Output Windows installers (.exe / .msi):
# src-tauri/target/release/bundle/nsis/GanttStudio Local_0.1.0_x64-setup.exe`}
            </pre>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-semibold text-slate-900">
              {isPt
                ? '3. Alternativa: Electron + electron-builder (.exe portátil ou instalador)'
                : '3. Alternative: Electron + electron-builder (Portable or NSIS .exe)'}
            </h3>
            <pre className="p-3 rounded-md bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto">
{`npm install -D electron electron-builder
# Load dist/index.html via BrowserWindow.loadFile('dist/index.html')
# Ensure base: './' in vite.config.ts before npm run build
npx electron-builder --win portable nsis`}
            </pre>
          </section>

          <p className="text-[11px] text-slate-500">
            {isPt
              ? 'Um guia completo com os arquivos de configuração de exemplo também está salvo no repositório em PACKAGING_WINDOWS_EXE.md.'
              : 'A full step-by-step reference with sample Tauri and Electron config files is also included in PACKAGING_WINDOWS_EXE.md.'}
          </p>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800"
          >
            {t(locale, 'packagingModalClose')}
          </button>
        </div>
      </div>
    </div>
  );
}
