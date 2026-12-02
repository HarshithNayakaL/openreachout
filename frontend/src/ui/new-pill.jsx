import React from 'react';
import {cn} from '@/lib/utils';

// "New" marker with a light beam travelling around its border.
export function NewPill({children='New',className=''}){
  return <span className={cn('beam-pill relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold text-violet-700',className)}>
    <span className="relative z-10 inline-flex items-center gap-1 whitespace-nowrap">{children}</span>
  </span>;
}
