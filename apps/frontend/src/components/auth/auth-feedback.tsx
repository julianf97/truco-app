interface AuthFeedbackProps {
  message: string;
}

export default function AuthFeedback({ message }: AuthFeedbackProps) {
  if (!message) {
    return null;
  }

  return (
    <p
      className="rounded-xl border border-error/25 bg-red-50 px-3 py-2.5 text-center text-sm text-error"
      role="alert"
    >
      {message}
    </p>
  );
}
