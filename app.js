// app.js - robust parsing + smooth animation + single-ended feedback invocation
(function(){
  // elements (guarded)
  const picker = document.getElementById('targetPicker');
  const fallbackWrap = document.getElementById('fallbackPicker');
  const dateInput = document.getElementById('targetDate');
  const timeInput = document.getElementById('targetTime');

  const timeHHMM = document.getElementById('localClock');
  const isoNow = document.getElementById('isoNow');
  const daysEl = document.getElementById('days');
  const hoursEl = document.getElementById('hours');
  const minutesEl = document.getElementById('minutes');
  const secondsEl = document.getElementById('seconds');
  const millisEl = document.getElementById('millis');

  function safeGet(el, fallback){
    return el || fallback;
  }

  // default target: next local midnight (today 24:00)
  let targetDate = new Date(new Date().setHours(24,0,0,0));

  let endedShown = false; // ensure end feedback plays once per end

  function pad(n, width=2){ return String(n).padStart(width,'0'); }

  function supportsDateTimeLocal(){
    const inp = document.createElement('input');
    inp.setAttribute('type','datetime-local');
    return inp.type === 'datetime-local';
  }

  function parseDateTimeLocal(val){
    // robustly parse strings like "YYYY-MM-DDTHH:MM" or "YYYY-MM-DDTHH:MM:SS"
    if(!val || typeof val !== 'string') return null;
    const parts = val.split('T');
    if(parts.length !== 2) return null;
    const date = parts[0].split('-').map(x=>parseInt(x,10));
    const timeParts = parts[1].split(':');
    const year = date[0], month = (date[1]||1)-1, day = date[2]||1;
    const hour = parseInt(timeParts[0]||'0',10) || 0;
    const minute = parseInt(timeParts[1]||'0',10) || 0;
    const second = parseInt(timeParts[2]||'0',10) || 0;
    const d = new Date(year, month, day, hour, minute, second, 0);
    return isNaN(d.getTime()) ? null : d;
  }

  function toDateTimeLocalValue(d){
    // format YYYY-MM-DDTHH:MM:SS (local)
    if(!d || !(d instanceof Date)) return '';
    const yyyy = d.getFullYear();
    const mm = pad(d.getMonth()+1);
    const dd = pad(d.getDate());
    const hh = pad(d.getHours());
    const min = pad(d.getMinutes());
    const ss = pad(d.getSeconds());
    return `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}`;
  }

  function toDateValue(d){
    if(!d) return '';
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  }

  function toTimeValue(d){
    if(!d) return '';
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  // session persistence
  function saveTargetToSession(){
    try{ sessionStorage.setItem('countdown_target', targetDate.toISOString()); }catch(e){}
  }
  function loadTargetFromSession(){
    try{
      const v = sessionStorage.getItem('countdown_target');
      if(v){
        const d = new Date(v);
        if(!isNaN(d)) targetDate = d;
      }
    }catch(e){}
  }
  loadTargetFromSession();

  // initialize pickers (support + fallback)
  (function initPickers(){
    const supported = supportsDateTimeLocal();
    if(supported && picker){
      picker.style.display = '';
      if(fallbackWrap) fallbackWrap.style.display = 'none';
      // set initial value to current target
      picker.value = toDateTimeLocalValue(targetDate);
      // use input event (fires while selecting on some browsers) and change as fallback
      picker.addEventListener('input', ()=>{
        const parsed = parseDateTimeLocal(picker.value);
        if(parsed) { targetDate = parsed; endedShown = false; saveTargetToSession(); }
      });
      picker.addEventListener('change', ()=>{
        const parsed = parseDateTimeLocal(picker.value);
        if(parsed) { targetDate = parsed; endedShown = false; saveTargetToSession(); }
      });
    } else {
      // fallback: show date+time inputs
      if(picker) picker.style.display = 'none';
      if(fallbackWrap) fallbackWrap.style.display = 'grid';
      if(dateInput) dateInput.value = toDateValue(targetDate);
      if(timeInput) timeInput.value = toTimeValue(targetDate);
      function updateFromFallback(){
        if(!dateInput || !dateInput.value) return;
        const timePart = timeInput && timeInput.value ? timeInput.value : '00:00:00';
        const combined = dateInput.value + 'T' + timePart;
        const parsed = parseDateTimeLocal(combined);
        if(parsed){ targetDate = parsed; endedShown = false; saveTargetToSession(); }
      }
      if(dateInput) dateInput.addEventListener('change', updateFromFallback);
      if(timeInput) timeInput.addEventListener('change', updateFromFallback);
    }
  })();

  // reflect saved target back to inputs (useful on reload)
  (function reflectSavedToInputs(){
    try{
      const supported = supportsDateTimeLocal();
      const saved = sessionStorage.getItem('countdown_target');
      if(saved){
        const d = new Date(saved);
        if(!isNaN(d)){
          targetDate = d;
          if(supported && picker) picker.value = toDateTimeLocalValue(targetDate);
          if(!supported){
            if(dateInput) dateInput.value = toDateValue(targetDate);
            if(timeInput) timeInput.value = toTimeValue(targetDate);
          }
        }
      }
    }catch(e){}
  })();

  // update UI helper: adds small animation when value changes
  function updateNum(el, newVal){
    if(!el) return;
    const sNew = String(newVal);
    if(el.textContent !== sNew){
      el.textContent = sNew;
      const pill = el.closest && el.closest('.pill');
      if(pill){
        pill.classList.add('updated');
        window.clearTimeout(pill._removeTimeout);
        pill._removeTimeout = setTimeout(()=>pill.classList.remove('updated'), 300);
      }
    }
  }

  function showEndedFeedbackOnce(){
    if(endedShown) return;
    endedShown = true;
    try{ document.body.animate([{transform:'scale(1)'},{transform:'scale(1.01)'},{transform:'scale(1)'}], {duration:700}); }catch(e){}
    if(isoNow) isoNow.textContent = '🎉 时间到啦！';
    try { if(window.navigator && navigator.vibrate) navigator.vibrate(200); }catch(e){}
  }

  // main update loop (never fully stops; reacts to targetDate changes)
  function update(){
    const now = new Date();
    if(isoNow) isoNow.textContent = now.toLocaleString();
    if(timeHHMM) timeHHMM.textContent = pad(now.getHours())+':'+pad(now.getMinutes())+':'+pad(now.getSeconds());

    if(!targetDate || isNaN(targetDate.getTime())){
      if(isoNow) isoNow.textContent = '⚠️ 目标日期无效';
      requestAnimationFrame(update);
      return;
    }

    const diff = targetDate.getTime() - now.getTime();
    if(diff <= 0){
      updateNum(daysEl, '0');
      updateNum(hoursEl, '00');
      updateNum(minutesEl, '00');
      updateNum(secondsEl, '00');
      updateNum(millisEl, '000');
      showEndedFeedbackOnce();
      // still continue loop so that if user changes the target, countdown resumes
      requestAnimationFrame(update);
      return;
    } else {
      // reset endedShown if target is moved to future
      if(endedShown) endedShown = false;
    }

    const days = Math.floor(diff / (24*3600*1000));
    const hours = Math.floor((diff % (24*3600*1000)) / (3600*1000));
    const minutes = Math.floor((diff % (3600*1000)) / (60*1000));
    const seconds = Math.floor((diff % (60*1000)) / 1000);
    const millis = diff % 1000;

    updateNum(daysEl, days);
    updateNum(hoursEl, pad(hours,2));
    updateNum(minutesEl, pad(minutes,2));
    updateNum(secondsEl, pad(seconds,2));
    updateNum(millisEl, pad(millis,3));

    requestAnimationFrame(update);
  }

  // start the loop
  requestAnimationFrame(update);
})();