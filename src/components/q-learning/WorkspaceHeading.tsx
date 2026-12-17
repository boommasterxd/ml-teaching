import { Blocks, Map as MapIcon } from 'lucide-react';
import { CardTitle } from '@/components/ui/card';
import type { ReactNode } from 'react';

export default function WorkspaceHeading({
  program,
  children,
}: {
  program?: string;
  children?: ReactNode;
}) {
  const Icon = program ? Blocks : MapIcon;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2">
      <CardTitle className="robot-heading text-xl">
        <Icon aria-hidden="true" />
        {program ?? 'Spielfeld'}
      </CardTitle>
      {children}
      <a
        href={program ? '#spielfeld' : '#programm'}
        className="control-focus inline-flex min-h-11 items-center text-sm font-medium text-primary underline lg:hidden"
      >
        <span className="sr-only">Zum </span>
        {program ? 'Spielfeld' : 'Programm'}
      </a>
    </div>
  );
}
