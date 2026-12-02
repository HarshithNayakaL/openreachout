// Local shim: BoardUI uses this hook to swap demo copy in its docs. The app renders copy as-is.
export function useTemplateCopy(){return <T,>(node:T)=>node;}
