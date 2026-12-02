import React,{useMemo,useState} from 'react';
import {useTable,tableFeatures,columnFilteringFeature,globalFilteringFeature,columnVisibilityFeature,rowSortingFeature,rowPaginationFeature,createSortedRowModel,createFilteredRowModel,createPaginatedRowModel,filterFns,sortFns,flexRender} from '@tanstack/react-table';
import {ArrowUpDown,FolderOpen,Mail,MoreHorizontal,Search,Download,ChevronLeft,ChevronRight,ListChecks} from 'lucide-react';
import {Table,TableBody,TableCell,TableHead,TableHeader,TableRow} from '@/components/ui/table';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Progress} from '@/components/ui/progress';
import {InputGroup,InputGroupAddon,InputGroupInput} from '@/components/ui/input-group';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuSeparator,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import {ToggleGroup,ToggleGroupItem} from '@/components/ui/toggle-group';

const stateLabel={review:'Needs review',ready:'Ready',researching:'Researching',running:'Researching',attention:'Needs attention',failed:'Failed'};
const date=value=>value?new Date(value*1000).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'—';
const features=tableFeatures({columnFilteringFeature,globalFilteringFeature,columnVisibilityFeature,rowSortingFeature,rowPaginationFeature,filteredRowModel:createFilteredRowModel(),sortedRowModel:createSortedRowModel(),paginatedRowModel:createPaginatedRowModel(),filterFns,sortFns});
export function StatusBadge({list}){
  if(list.mode==='demo')return <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">Demo</Badge>;
  const label=stateLabel[list.state]||list.state;
  const tone=list.state==='ready'?'border-emerald-200 bg-emerald-50 text-emerald-700':list.state==='failed'||list.state==='attention'?'border-red-200 bg-red-50 text-red-700':'';
  return <Badge variant="outline" className={tone}>{label}</Badge>;
}

// Datatable after shadcndashboard Datatable 01/04/05: search, filter, sort, pagination, export.
export function ListsTable({lists,navigate,compact=false}){
  const [sorting,setSorting]=useState([{id:'created_at',desc:true}]),[globalFilter,setGlobalFilter]=useState(''),[mode,setMode]=useState('all');
  const data=useMemo(()=>mode==='all'?lists:lists.filter(list=>list.mode===mode),[lists,mode]);
  const open=list=>navigate('/app/lists/'+list.id);
  const columns=useMemo(()=>[
    {accessorKey:'name',header:({column})=><SortButton column={column}>Audience</SortButton>,cell:({row})=><button type="button" onClick={()=>open(row.original)} className="flex items-center gap-3 text-left"><span className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted/40"><FolderOpen className="size-4 text-muted-foreground"/></span><span className="grid min-w-0 whitespace-normal"><span className="font-medium hover:underline">{row.original.name}</span><span className="text-xs text-muted-foreground">{row.original.desired_count?`${row.original.desired_count} requested`:''}</span></span></button>},
    {accessorKey:'count',header:({column})=><SortButton column={column}>Leads</SortButton>,cell:({row})=><span className="tabular-nums">{row.original.count}</span>},
    {accessorKey:'draft_count',meta:'hidden xl:table-cell',header:({column})=><SortButton column={column}>Drafts</SortButton>,cell:({row})=>{const {count,draft_count}=row.original;return <div className="flex w-32 items-center gap-2"><Progress value={count?draft_count/count*100:0} className="h-1.5 flex-1"/><span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{draft_count}/{count}</span></div>;}},
    {accessorKey:'state',meta:'hidden lg:table-cell',header:'Status',cell:({row})=><StatusBadge list={row.original}/>},
    {accessorKey:'created_at',meta:'hidden lg:table-cell',header:({column})=><SortButton column={column}>Created</SortButton>,cell:({row})=><span className="text-muted-foreground">{date(row.original.created_at)}</span>},
    {id:'actions',header:'',cell:({row})=><DropdownMenu><DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.original.name}`}><MoreHorizontal/></Button>}/><DropdownMenuContent align="end">
      <DropdownMenuItem onClick={()=>open(row.original)}><ListChecks/>Open leads</DropdownMenuItem>
      <DropdownMenuItem onClick={()=>navigate(`/app/lists/${row.original.id}/drafts`)}><Mail/>Open drafts</DropdownMenuItem>
      <DropdownMenuSeparator/>
      <DropdownMenuItem render={<a href={`/api/lists/${row.original.id}/export?all=true`}/>}><Download/>Export CSV</DropdownMenuItem>
    </DropdownMenuContent></DropdownMenu>},
  ],[navigate]);
  const table=useTable({features,data,columns,state:{sorting,globalFilter},onSortingChange:setSorting,onGlobalFilterChange:setGlobalFilter,initialState:{pagination:{pageSize:compact?5:10}}});
  return <div className="flex flex-col">
    {!compact&&<div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
      <InputGroup className="w-full max-w-xs"><InputGroupAddon><Search/></InputGroupAddon><InputGroupInput placeholder="Search lists…" value={globalFilter} onChange={event=>setGlobalFilter(event.target.value)} aria-label="Search lists"/></InputGroup>
      <ToggleGroup value={[mode]} onValueChange={value=>value[0]&&setMode(value[0])} variant="outline" size="sm" spacing={0} aria-label="Filter by mode">{[['all','All'],['live','Live'],['demo','Demo']].map(([value,label])=><ToggleGroupItem key={value} value={value} className="px-3">{label}</ToggleGroupItem>)}</ToggleGroup>
      <span className="ml-auto text-sm text-muted-foreground">{table.getFilteredRowModel().rows.length} lists</span>
    </div>}
    <div className="overflow-x-auto"><Table>
      <TableHeader>{table.getHeaderGroups().map(group=><TableRow key={group.id} className="bg-muted/40 hover:bg-muted/40">{group.headers.map(header=><TableHead key={header.id} className={`h-10 px-4 text-xs font-medium text-muted-foreground ${header.column.columnDef.meta||''}`}>{header.isPlaceholder?null:flexRender(header.column.columnDef.header,header.getContext())}</TableHead>)}</TableRow>)}</TableHeader>
      <TableBody>{table.getRowModel().rows.length?table.getRowModel().rows.map(row=><TableRow key={row.id}>{row.getVisibleCells().map(cell=><TableCell key={cell.id} className={`px-4 py-3 ${cell.column.columnDef.meta||''}`}>{flexRender(cell.column.columnDef.cell,cell.getContext())}</TableCell>)}</TableRow>):<TableRow><TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">No lists match.</TableCell></TableRow>}</TableBody>
    </Table></div>
    {!compact&&table.getPageCount()>1&&<div className="flex items-center justify-between border-t px-4 py-3 text-sm text-muted-foreground"><span>Page {table.state.pagination.pageIndex+1} of {table.getPageCount()}</span><div className="flex gap-2"><Button variant="outline" size="sm" onClick={()=>table.previousPage()} disabled={!table.getCanPreviousPage()}><ChevronLeft/>Previous</Button><Button variant="outline" size="sm" onClick={()=>table.nextPage()} disabled={!table.getCanNextPage()}>Next<ChevronRight/></Button></div></div>}
  </div>;
}
function SortButton({column,children}){return <Button variant="ghost" size="sm" className="-ml-2 h-7 px-2 text-xs font-medium text-muted-foreground" onClick={()=>column.toggleSorting(column.getIsSorted()==='asc')}>{children}<ArrowUpDown className="size-3"/></Button>;}
