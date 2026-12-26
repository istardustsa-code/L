import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = 'حدث خطأ غير متوقع أثناء عرض الصفحة.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error && String(parsed.error).includes('Quota exceeded')) {
        message = 'تم تجاوز حد الاستخدام اليومي لقاعدة البيانات. يُرجى المحاولة لاحقاً.';
      } else if (parsed && parsed.error && String(parsed.error).includes('permission')) {
        message = 'لا تملك صلاحية الوصول إلى هذه البيانات. تأكد من تسجيل الدخول بحساب المحاضر المعتمد.';
      }
    } catch {
      if (error.message && error.message.length < 180) {
        message = error.message;
      }
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('UI ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#F7F8F6] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full bg-white border border-[#E0E5DF] rounded-xl p-8 text-center">
            <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#18221F] mb-2">تعذّر إكمال العملية</h1>
            <p className="text-sm text-[#52605B] leading-relaxed mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F4C45] text-white text-sm font-medium hover:bg-[#0B3B35] transition-colors whitespace-nowrap"
            >
              <RotateCw className="w-4 h-4" />
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
