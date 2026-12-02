import React from 'react';
import {Button as BoardButton,ButtonLink as BoardLink} from '@/components/base/buttons/button';
export function Button({className='',...props}){return <BoardButton className={`ora-button ${className}`} {...props}/>;}
export function ButtonLink({className='',...props}){return <BoardLink className={`ora-button ${className}`} {...props}/>;}
export {Textarea} from '@/components/base/textarea/textarea';
export {NumberField} from '@/components/base/number-field/number-field';
export {Tabs,TabList,Tab,TabPanel} from '@/components/base/tabs/tabs';
export {Table,TableHeader,TableColumn,TableBody,TableRow,TableCell} from '@/components/base/table/table';
