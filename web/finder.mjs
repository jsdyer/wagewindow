// The native occupation list remains available for the full set of matches.
export function finder(index, choose, update) {
  const $=id=>document.getElementById(id);
  const search=$('search'), menu=$('suggestions'), list=$('matches'), form=$('find-job');
  let active=-1;
  function close() {
    active=-1;
    search.setAttribute('aria-expanded','false');
    search.removeAttribute('aria-activedescendant');
    menu.hidden=true;
  }
  function select(code) {
    if(!code)return;
    close();
    choose(code);
  }
  function show() {
    close();
    const options=[...$('occupation').options];
    if(!search.value.trim()||!index.occupations)return;
    const limit=8;
    $('search-count').textContent=options.length>limit?'First '+limit+' of '+options.length+' results · Keep typing to narrow the list':
      options.length?options.length+(options.length===1?' occupation':' occupations'):'No match. Try part of a title or a five-digit NOC code.';
    const matches=options.slice(0,limit).map(({value},i)=>{
      const job=index.occupations[value];
      const row=document.createElement('li'), code=document.createElement('strong'), label=document.createElement('span');
      row.id='result-'+i;
      row.setAttribute('role','option');
      row.setAttribute('aria-selected','false');
      row.dataset.noc=value;
      code.textContent=value;
      label.textContent=job.name;
      const secondary=document.createElement('small');
      secondary.textContent=job.name_fr;
      label.append(secondary);
      row.append(code,label);
      row.onclick=()=>select(value);
      return row;
    });
    list.replaceChildren(...matches);
    menu.hidden=false;
    list.scrollTop=0;
    search.setAttribute('aria-expanded','true');
  }
  search.addEventListener('input',()=>{update();show();});
  search.addEventListener('focus',show);
  search.addEventListener('click',()=>{if(menu.hidden)show();});
  search.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!menu.hidden){event.preventDefault();close();return;}
    if(!['ArrowUp','ArrowDown'].includes(event.key))return;
    if(menu.hidden)show();
    if(menu.hidden||!list.childElementCount)return;
    event.preventDefault();
    list.children[active]?.setAttribute('aria-selected','false');
    const last=list.childElementCount-1;
    active=event.key==='ArrowUp'?(active<=0?last:active-1):(active===last?0:active+1);
    const row=list.children[active];
    search.setAttribute('aria-activedescendant',row.id);
    row.setAttribute('aria-selected','true');
    row.scrollIntoView({block:'nearest'});
  });
  document.addEventListener('focusin',event=>{if(!form.contains(event.target))close();});
  document.addEventListener('pointerdown',event=>{if(!form.contains(event.target))close();});
  form.onsubmit=event=>{
    event.preventDefault();
    const code=active>=0?list.children[active].dataset.noc:$('occupation').value;
    if(code)select(code);
    else{show();search.focus();}
  };
}
