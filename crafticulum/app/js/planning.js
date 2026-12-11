/* Planning: the full sequence of learning page, as it was, shown inside the app. */
import {icon} from "./core.js?v=237";
import {frame} from "./full.js?v=237";
export function render(){
  return `<div class="cover teal"><div class="pgicon" style="background:#0F7C86">${icon("planning", 28, "#fff")}</div></div>
  <div class="ph"><div><h1>Planning</h1><div class="props"><span class="prop"><i style="background:#0F7C86"></i>Each unit's sequence of learning</span><span class="prop">Build, download and share by unit</span></div></div><a class="btn" href="#week">This week</a></div>` + frame("seq", "", "planning");
}
