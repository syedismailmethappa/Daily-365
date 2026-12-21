import { Link } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';

export default function ThankYou() {
  const { user } = useAuth();
  const name = user.user_metadata?.full_name || user.user_metadata?.name || 'there';

  return (
    <AuthLayout
      eyebrow="Sign-in complete"
      title={`Welcome, ${name}!`}
      subtitle="You are signed in to Daily 365."
    >
      <p className="presenter-credit">Every Day Counts. Head to your workspace to track attendance.</p>
      <Link className="primary-button" to="/dashboard">Continue to dashboard</Link>
    </AuthLayout>
  );
}
