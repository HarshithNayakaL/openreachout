import React,{useEffect,useRef} from 'react';
import * as echarts from 'echarts/core';
import {RadarChart} from 'echarts/charts';
import {RadarComponent,TooltipComponent} from 'echarts/components';
import {CanvasRenderer} from 'echarts/renderers';
echarts.use([RadarChart,RadarComponent,TooltipComponent,CanvasRenderer]);
// EvilCharts static radar styling: dashed rings, start angle 90, soft filled polygon, coloured-border dots.
export default function FitRadar({indicators,series,label}){
  const node=useRef(null);
  useEffect(()=>{
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const chart=echarts.init(node.current,null,{renderer:'canvas'});
    const colors=['#1F5E4B','#C8963E'];
    chart.setOption({animation:!reduce,animationDuration:900,tooltip:{trigger:'item',confine:true,textStyle:{fontFamily:'DM Sans',fontSize:13}},
      radar:{indicator:indicators.map(name=>({name,max:5})),startAngle:90,radius:'66%',splitNumber:4,axisName:{color:'#4F5852',fontFamily:'DM Sans',fontSize:13},
        splitLine:{lineStyle:{color:'#D9D6CC',type:[3,4]}},splitArea:{show:false},axisLine:{lineStyle:{color:'#E4E1D8'}}},
      series:[{type:'radar',symbol:'circle',symbolSize:7,data:series.map((item,index)=>({name:item.name,value:item.values,
        itemStyle:{color:'#fff',borderColor:colors[index],borderWidth:2},lineStyle:{color:colors[index],width:2},
        areaStyle:{color:new echarts.graphic.RadialGradient(.5,.5,.8,[{offset:0,color:colors[index]+'10'},{offset:1,color:colors[index]+'55'}])}}))}]});
    const resize=new ResizeObserver(()=>chart.resize());resize.observe(node.current);
    return()=>{resize.disconnect();chart.dispose();};
  },[indicators,series]);
  return <div ref={node} className="ora-radar" role="img" aria-label={label}/>;
}
