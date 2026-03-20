import { clsx } from 'clsx';

export function Table({ children, className }) {
  return (
    <div className="overflow-x-auto">
      <table className={clsx('w-full text-sm', className)}>
        {children}
      </table>
    </div>
  );
}

export function Thead({ children }) {
  return <thead className="bg-gray-50 border-b border-gray-200">{children}</thead>;
}

export function Th({ children, className }) {
  return (
    <th className={clsx('px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider', className)}>
      {children}
    </th>
  );
}

export function Td({ children, className }) {
  return (
    <td className={clsx('px-4 py-3 text-gray-700', className)}>
      {children}
    </td>
  );
}

export function Tr({ children, className, onClick }) {
  return (
    <tr className={clsx('border-b border-gray-100 hover:bg-gray-50 transition-colors', onClick && 'cursor-pointer', className)} onClick={onClick}>
      {children}
    </tr>
  );
}
