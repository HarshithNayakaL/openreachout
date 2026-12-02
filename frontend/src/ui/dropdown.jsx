import React from 'react';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {cn} from '@/lib/utils';

// One dropdown for the whole app: the styled Select, never the browser's native control.
export function Dropdown({value,onChange,options,id,label,size='default',className,disabled}){
  const items=options.map(o=>typeof o==='string'?{value:o,label:o}:o);
  return <Select value={value} onValueChange={v=>v!=null&&onChange(v)} items={items} disabled={disabled}>
    <SelectTrigger id={id} aria-label={label} size={size} className={cn('min-w-0',className)}><SelectValue/></SelectTrigger>
    <SelectContent>{items.map(o=><SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
  </Select>;
}
