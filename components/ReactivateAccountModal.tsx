'use client';

import { useRef, useState } from 'react';
import { AlertCircle, RotateCcw, X } from 'lucide-react';
import { Card } from './Card';
import { Button } from './Button';

interface ReactivationAccount {
  name: string;
  email: string;
  studentId: string | null;
  department: {
    name: string;
    faculty: { name: string } | null;
  } | null;
}

interface ReactivateAccountModalProps {
  account: ReactivationAccount;
  onClose: () => void;
  onConfirm: () => Promise<unknown>;
}

function getErrorMessage(error: unknown) {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = error.response;
    if (
      typeof response === 'object' &&
      response !== null &&
      'data' in response &&
      typeof response.data === 'object' &&
      response.data !== null &&
      'message' in response.data &&
      typeof response.data.message === 'string'
    ) {
      return response.data.message;
    }
  }
  return error instanceof Error ? error.message : 'Could not reactivate this account.';
}

export default function ReactivateAccountModal({
  account,
  onClose,
  onConfirm,
}: ReactivateAccountModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const submittingRef = useRef(false);

  const confirmReactivation = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await onConfirm();
      onClose();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reactivate-title"
    >
      <Card className="w-full max-w-lg p-6 shadow-2xl">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="reactivate-title" className="text-xl font-bold text-gray-900">
              Reactivate account?
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              This will restore sign-in access for this account.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close reactivation dialog"
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
          <p className="font-semibold text-gray-900">{account.name}</p>
          <p className="mt-1 text-sm text-gray-600">{account.studentId || account.email}</p>
          {account.studentId && <p className="text-sm text-gray-600">{account.email}</p>}
          {account.department && (
            <p className="mt-2 text-sm text-gray-600">
              {account.department.name}
              {account.department.faculty ? ` · ${account.department.faculty.name}` : ''}
            </p>
          )}
        </div>

        {errorMessage && (
          <p role="alert" className="mt-4 flex items-start gap-2 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            {errorMessage}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={confirmReactivation}
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 bg-green-700 text-white"
          >
            <RotateCcw className={`h-4 w-4 ${isSubmitting ? 'animate-spin' : ''}`} />
            {isSubmitting ? 'Reactivating...' : 'Confirm Reactivation'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
