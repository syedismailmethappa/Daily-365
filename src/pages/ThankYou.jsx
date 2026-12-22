import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';

export default function ThankYou() {
  const { user, profile } = useAuth();
  const name = profile?.full_name || user?.user_metadata?.full_name || user?.user_metadata?.name || 'there';

  return (
    <AuthLayout
      eyebrow="Employee Portal"
      title={`Welcome, ${name}`}
      subtitle="You have signed in successfully to your workspace."
    >
      <div className="rounded-xl border border-white/10 bg-[#08080A] p-5 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <p className="text-sm text-zinc-300">
          Every Day Counts. Head to your dashboard to track attendance and manage requests.
        </p>
      </div>
      <Link
        to="/dashboard"
        className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 text-sm font-semibold text-zinc-950 shadow-lg shadow-orange-500/20 hover:bg-orange-400 transition-colors"
      >
        Continue to dashboard <ArrowRight className="h-4 w-4" />
      </Link>
    </AuthLayout>
  );
}
