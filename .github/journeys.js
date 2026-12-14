// Run only on the fictional-data page served from the temporary CI directory.
(async () => {
  const find = q => document.querySelector(q);
  const check = (condition, message) => { if(!condition) throw Error(message); };
  async function until(predicate, description){
    for(let i=0;i<150;i++){
      if(predicate()) return;
      await new Promise(resolve=>setTimeout(resolve,25));
    }
    throw Error(description);
  }
  try{
    await until(()=>find(".day-start"),"Today did not render");
    check(document.documentElement.scrollWidth <= innerWidth+1, "Page is wider than the viewport");
    find(".day-start [data-finder]").click();
    const input=find("#quickFind");
    input.value="0043";
    input.dispatchEvent(new Event("input"));
    check(find("#findResults a")?.textContent.includes("Zoë Reed"), "Learner ID search failed");
    find("#findResults a").click();
    await until(()=>find("#panel .panel-b"),"Learner profile did not open");
    location.hash="#registers/g1";
    await until(()=>find('[data-l="l1"][data-m="p"]'),"Register did not open");
    find('[data-l="l1"][data-m="p"]').click();
    await until(()=>find('[data-l="l1"][data-m="p"][aria-pressed="true"]'),"Register mark was not applied");
    await until(()=>find("#toasts")?.textContent.includes("Saved"),"Save was not confirmed");
    location.hash="#planning";
    await new Promise(resolve=>setTimeout(resolve,1));
    location.hash="#today";
    await until(()=>find(".day-start"),"Today was not restored");
    await new Promise(resolve=>setTimeout(resolve,150));
    check(!!find(".day-start"),"A slow route replaced Today");
    document.body.setAttribute("data-result","passed");
  }catch(e){
    document.body.setAttribute("data-result","failed");
    document.body.setAttribute("data-reason",String(e.message).slice(0,130));
  }
})();
