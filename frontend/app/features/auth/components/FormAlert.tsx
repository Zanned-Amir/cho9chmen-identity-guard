interface FormAlertProps {
  message?: string;
}

export function FormAlert({ message }: FormAlertProps) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3"
    >
      <p className="text-sm font-medium text-red-500">{message}</p>
    </div>
  );
}
