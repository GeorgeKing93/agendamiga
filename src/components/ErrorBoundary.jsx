import { Component } from 'react';
import { RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Erro inesperado',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#FAF7F5] flex items-center justify-center px-6">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 border border-[#EFE8E3] text-center shadow-lg">
            <h2 className="font-display text-xl font-bold text-[#2D2427]">
              Ops, algo travou por aqui
            </h2>
            <p className="text-xs text-[#6E5F64] mt-2 leading-relaxed">
              Toque no botão abaixo para recarregar o aplicativo. Seus dados continuam salvos no aparelho.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full h-11 rounded-2xl bg-[#B85D6E] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Recarregar aplicativo</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
