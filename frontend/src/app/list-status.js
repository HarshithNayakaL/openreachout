// Maps saved lists to agent-work statuses for header and dashboard widgets.
export const listItems=lists=>(lists||[]).map(list=>{
  const running=['running','researching','queued'].includes(list.state),failed=['failed','interrupted'].includes(list.state);
  const status=running?'running':failed?'failed':list.state==='review'?'needs':list.count>0&&list.draft_count<list.count?'needs':'done';
  const detail=running?'Researching leads':failed?'Stopped · resume from the list':list.state==='review'?'Leads waiting for your review':status==='needs'?`${list.count-list.draft_count} leads without a draft`:`${list.count} leads · ${list.draft_count} drafts`;
  return {id:String(list.id),name:list.name,status,detail};
});
