import React from 'react';
import {RadioGroup,Radio,Label} from 'react-aria-components';
// BoardUI RadioCard pattern: a whole card selects, with a dot glyph that matches the checkbox family.
export function RadioCards({label,value,onChange,options,className='',compact=false}){
  return <RadioGroup value={value} onChange={onChange} className={`ora-radio-group ${compact?'is-compact':''} ${className}`}>
    <Label className="ora-radio-label">{label}</Label>
    <div className="ora-radio-options">{options.map(option=><Radio key={option.value} value={option.value} className="ora-radio-card">
      {({isSelected})=><><span className={`ora-radio-dot ${isSelected?'is-selected':''}`} aria-hidden="true"/><span className="ora-radio-text">{option.icon&&<option.icon className="ora-radio-icon"/>}<strong>{option.title}</strong>{option.description&&<small>{option.description}</small>}</span></>}
    </Radio>)}</div>
  </RadioGroup>;
}
