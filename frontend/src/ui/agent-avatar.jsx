import React from 'react';
import {BotAvatar} from 'bot-avatars';
// libraries.dev Bot Avatars: canvas-drawn, respects reduced motion, role="img" with a state label.
export function AgentAvatar({state='default',size=72,type='pebble'}){
  return <BotAvatar type={type} state={state} size={size} color="#2F6B55" shading="fabric" face="eyes"/>;
}
