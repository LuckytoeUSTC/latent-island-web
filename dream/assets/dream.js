/* 赓澜社 · 社内资料室 */
(function () {
  var form = document.getElementById('pull-form');
  if (form) {
    var table = document.getElementById('dir-table');
    var input = form.querySelector('input');
    var result = document.getElementById('pull-res');
    // 首页只需号目。目录直接读表，不另存撤销卷的资料。
    var ids = table ? Array.from(table.tBodies[0].rows, function (row) {
      return row.id.slice(2);
    }) : [
      '2026-047', '2026-046', '2024-041', '2023-039', '2021-034', '2019-032',
      '2017-028', '2016-025', '2011-019', '2006-014', '2003-011', '2001-008',
      '2000-007', '1999-006', '1998-003', '1998-001'
    ];

    function parse(text) {
      var s = text.normalize('NFKC').replace(/\s/g, '');
      if (/^\d{4}$/.test(s)) return s;
      var m = s.match(/^第?(\d{1,3})号?$/);
      if (m) return m[1].padStart(3, '0');
      m = s.match(/^(\d{4})[-—–.,、。/年]?第?(\d{1,3})号?$/) ||
          s.match(/^(?:赓录字)?[〔[(](\d{4})[〕\])]第?(\d{1,3})号?$/);
      return m ? m[1] + '-' + m[2].padStart(3, '0') : '';
    }

    function matches(query) {
      return ids.filter(function (id) {
        return id === query || id.slice(0, 4) === query || id.slice(5) === query;
      });
    }

    function show() {
      var hash = location.hash;
      var row = table && document.getElementById(hash.slice(1));
      var old = table && table.querySelector('tr.hit');
      if (old) old.classList.remove('hit');
      result.textContent = '';
      if (row && table.contains(row) && row.matches('tr[id^="r-"]')) {
        input.value = row.id.slice(2);
        row.classList.add('hit');
        row.tabIndex = -1;
        row.focus({ preventScroll: true });
        row.scrollIntoView({ block: 'center' });
      } else if (/^#pull-\d{3,4}$/.test(hash)) {
        input.value = hash.slice(6);
        var found = matches(input.value);
        result.textContent = found.length ? '查到 ' + found.length + ' 个编号，请点选：' : '资料室未录此号。';
        found.forEach(function (id) {
          var link = document.createElement('a');
          link.href = (table ? '' : 'dang/index.html') + '#r-' + id;
          link.textContent = '赓录字〔' + id.slice(0, 4) + '〕第' + id.slice(5) + '号';
          result.appendChild(link);
        });
      }
    }

    input.addEventListener('input', function () { result.textContent = ''; });
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var query = parse(input.value);
      if (!query) {
        result.textContent = input.value.trim() ? '请核对写法，如 1998-003 或 赓录字〔1998〕第003号。' : '请输入编号、年份或序号。';
        return;
      }
      var found = matches(query);
      if (!found.length) { result.textContent = '资料室未录此号。'; return; }
      var hash = found.length > 1 ? '#pull-' + query : '#r-' + found[0];
      if (found.length === 1 && !table) location.href = 'dang/index.html' + hash;
      else if (hash === location.hash) show();
      else location.hash = hash;
    });
    window.addEventListener('hashchange', show);
    window.addEventListener('pageshow', show);
  }

  document.querySelectorAll('.note-box[data-note]').forEach(function (box) {
    var key = 'li:dream:note:' + box.dataset.note;
    var text = box.querySelector('textarea');
    var status = box.querySelector('.st');
    var clear = box.querySelector('.btn-ghost');
    var armed = null;
    var unsaved = false;
    text.autocomplete = 'off';
    status.setAttribute('role', 'status');

    function disarm() {
      clearTimeout(armed);
      armed = null;
      clear.textContent = '擦掉';
      clear.classList.remove('arm');
    }

    function report(message) {
      status.className = message ? 'st error' : text.value ? 'st on' : 'st';
      status.textContent = message || (text.value ? '已记下，笔记留在这一页' : '笔记留在这一页');
    }

    function load() {
      disarm();
      if (unsaved) return;
      try {
        text.value = localStorage.getItem(key) || '';
        report();
      } catch (e) {
        report('暂时读不到笔记。');
      }
    }

    function save(value) {
      try {
        if (value) localStorage.setItem(key, value);
        else localStorage.removeItem(key);
        unsaved = false;
        if (!value) text.value = '';
        report();
      } catch (e) {
        unsaved = true;
        report(value ? '未保存，请先抄下笔记。' : '未能擦掉已存笔记。');
      }
    }

    text.addEventListener('input', function () {
      disarm();
      save(text.value);
    });
    clear.addEventListener('click', function () {
      if (!armed) {
        clear.textContent = '再点一次，擦掉';
        clear.classList.add('arm');
        armed = setTimeout(disarm, 4000);
        return;
      }
      disarm();
      save('');
    });
    clear.addEventListener('blur', disarm);
    window.addEventListener('pageshow', load);
    window.addEventListener('storage', function (event) {
      if (event.key === key || event.key === null) load();
    });
  });
})();

document.querySelectorAll('.compare').forEach(group => {
  const buttons = group.querySelectorAll('button');
  const readings = group.querySelectorAll('.reading');
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    buttons.forEach((other, j) => {
      other.setAttribute('aria-pressed', String(i === j));
      readings[j].hidden = i !== j;
    });
  }));
});

// GL-03 / 饕餮
(() => {
  const icon = document.querySelector('.mast-mark svg');
  if (!icon) return;
  const home = new URL('../../index.html', document.currentScript.src);
  const directory = icon.closest('a').href;
  let timer, running = false;
  icon.style.touchAction = 'manipulation';
  icon.style.cursor = 'pointer';
  icon.style.userSelect = 'none';
  icon.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (running) return;
    if (timer) return launch();
    timer = setTimeout(() => {
      timer = null;
      if (directory) location.assign(directory);
    }, 360);
  });
  icon.addEventListener('dblclick', event => {
    event.preventDefault();
    launch();
  });
  window.addEventListener('pagehide', () => { clearTimeout(timer); timer = null; });

  function launch() {
    clearTimeout(timer);
    timer = null;
    if (running) return;
    running = true;
    const root = document.documentElement;
    const startY = scrollY;
    const saved = new Map();
    function style(node, props) {
      if (!saved.has(node)) saved.set(node, node.getAttribute('style'));
      Object.assign(node.style, props);
    }
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const width = innerWidth, height = innerHeight;
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.scale(ratio, ratio);
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147483646;touch-action:none;cursor:none';
    canvas.setAttribute('aria-hidden','true');
    document.body.append(canvas);
    const controller = new AbortController();
    const options = {signal: controller.signal};
    let frame;
    const scroll = top => window.scrollTo({top,behavior:'instant'});
    function restore() {
      cancelAnimationFrame(frame);
      controller.abort();
      canvas.remove();
      saved.forEach((old, el) => {
        if (old === null) el.removeAttribute('style');
        else el.setAttribute('style',old);
      });
      scroll(startY);
      running = false;
    }
    window.addEventListener('pagehide', restore, options);
    window.addEventListener('resize', restore, options);
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') restore();
      else if (!e.ctrlKey && !e.metaKey) e.preventDefault();
    }, {...options,capture:true});
    window.addEventListener('wheel', e => e.preventDefault(), {...options,passive:false});
    const head = document.querySelector('.li-head');
    const foot = document.querySelector('.li-foot');
    const main = document.querySelector('main');
    const box = icon.getBoundingClientRect();
    const x0 = box.left + box.width / 2, y0 = box.top + box.height / 2;
    const smaller = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const maxSize = Math.min(width * .4, height * .34, 220);
    const parts = [];
    function add(el, fixed = false) {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return;
      const y = b.top + (fixed ? 0 : scrollY);
      const count = Math.ceil(b.height / Math.min(150, height*.36));
      for (let j=0; j<count; j++) {
        parts.push({el, fixed, y:y+(j+.5)*b.height/count,
          left:b.left, right:b.right, a:100*j/count, b:100*(j+1)/count, h:b.height/count});
      }
    }
    add(head.querySelector('.mast-top'),true);
    add(head.querySelector('nav'),true);
    for (const el of main.children) {
      if (el.matches('ul,ol') && getComputedStyle(el).display !== 'grid') {
        for (const li of el.children) add(li);
      } else if (el.matches('table')) {
        // Collapsed rules are painted by the table. Clip its surface at each row boundary.
        const table=el.getBoundingClientRect();
        const first=parts.length;
        for (const row of el.rows) add(row);
        let top=0;
        for (let i=first;i<parts.length;i++) {
          const part=parts[i];
          const bottom=part.y-scrollY+part.h/2-table.top;
          part.el=el;
          part.a=top;
          part.b=i===parts.length-1 ? 100 : Math.min(100,100*(bottom+1)/table.height);
          top=part.b;
        }
      } else add(el);
    }
    add(foot.querySelector('footer'),true);
    const endScroll = Math.max(0,root.scrollHeight-height);
    const ease = t => t*t*(3-2*t);
    const clamp = t => Math.max(0,Math.min(1,t));
    const lerp = (a,b,t) => a+(b-a)*t;
    const tail = [];
    const dust = [];
    let x=x0,y=y0,size=box.width,angle=0,clock=0;
    let last=0, finish=0;
    const limit = Math.max(145,Math.min(430,10000/parts.length));
    parts.forEach((p,i) => {
      p.start=last;
      p.duration=i===0?760:i===1?530:limit;
      p.dir=i%2?-1:1;
      p.zoom=lerp(48,maxSize,Math.pow((i+1)/parts.length,.82));
      p.camera=p.fixed?(i===0||i===1?0:endScroll):clamp((p.y-height*.48)/Math.max(1,endScroll))*endScroll;
      last+=p.duration;
    });
    const upper=new Path2D('M-12 -5 Q-6 -14 0 -5 T12 -5');
    const lower=new Path2D('M-12 5 Q-6 14 0 5 T12 5');
    function circle(px,py,r,color) {
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(px,py,r,0,Math.PI*2);ctx.fill();
    }
    function draw(open,turn) {
      ctx.clearRect(0,0,width,height);
      if (!finish) {
        tail.push({x,y,size});
        if (tail.length>10) tail.shift();
      }
      tail.forEach((v,i)=>circle(v.x,v.y,v.size*.14,'rgba(110,219,208,'+(.012*i)+')'));
      for (let k=dust.length-1;k>=0;k--) {
        const v=dust[k],t=(clock-v.time)/235;
        if (t>=1) {dust.splice(k,1);continue;}
        const a=ease(t);
        ctx.fillStyle=v.color;
        ctx.fillRect(lerp(v.x,x,a),lerp(v.y,y,a)+v.drift*Math.sin(t*Math.PI),v.w*(1-t),2);
      }
      ctx.save();
      ctx.translate(x,y);ctx.rotate(angle);
      const scale=size/36;
      ctx.scale(scale,scale);
      ctx.lineCap='round';ctx.strokeStyle='#95ded1';ctx.lineWidth=1.6;
      ctx.shadowColor='#80ede0';ctx.shadowBlur=Math.min(15,scale*4);
      for(const sign of [-1,1]){
        ctx.save();
        ctx.translate(-10,0);ctx.rotate(sign*(open*.66-.225));ctx.translate(10,0);
        ctx.stroke(sign<0?upper:lower);
        ctx.restore();
      }
      ctx.shadowBlur=0;
      circle(0,0,4.4,'#0d1014');circle(0,0,3.3,'#a5ede0');
      circle(.9,0,1.45,'#12272a');
      ctx.restore();
      if (finish) circle(x,y,Math.hypot(width,height)*turn**4,'white');
    }
    let t0, index=0;
    function tick(now) {
      if (t0===undefined) t0=now;
      clock=now-t0;
      if (smaller) {
        canvas.style.background='white';
        canvas.style.opacity=clamp(clock/380);
        if(clock>=400) {location.assign(home.href);return;}
      } else if (clock<480) {
        const t=ease(clock/480);
        scroll(startY*(1-t));
        x=x0+16*t+24*Math.sin(t*Math.PI); y=y0+26*Math.sin(t*Math.PI);
        size=lerp(box.width,48,t);
        draw(.34+.62*Math.sin(t*Math.PI),0);
      } else {
        const elapsed=clock-480;
        while(index<parts.length && elapsed>=parts[index].start+parts[index].duration) {
          const done=parts[index++];
          const cut=done.b;
          style(done.el,{clipPath:'inset('+cut+'% 0 0 0)'});
          if(index===2)style(head,{visibility:'hidden'});
          if(index===parts.length-1)style(main,{visibility:'hidden'});
          if(index===parts.length)style(foot,{visibility:'hidden'});
        }
        if(index<parts.length) {
          const p=parts[index],previous=parts[index-1];
          const t=clamp((elapsed-p.start)/p.duration);
          const arc=ease(clamp(t/.32));
          const progress=clamp((t-.12)/.88);
          const walk=.65*progress+.35*ease(progress);
          const camera=lerp(previous?.camera||0,p.camera,ease(t));
          scroll(camera);
          const bite=.5-.5*Math.cos(2*Math.PI*t*Math.max(1,Math.round(p.duration/205)));
          size=lerp(previous?.zoom||48,p.zoom,t)*(1+.075*bite);
          const from=p.dir>0?p.left:p.right,to=p.dir>0?p.right:p.left;
          const lastX=index===0?x0+16:(p.dir>0?previous.left:previous.right);
          const lastY=index===0?y0:previous.y-(previous.fixed?0:camera);
          const safe=size*.22;
          x=lerp(lastX,lerp(index===0?x0:from,to,walk),arc);
          x=Math.min(width-safe,Math.max(safe,x));
          y=lerp(lastY,p.y-(p.fixed?0:camera),arc);
          y=Math.max(safe,Math.min(height-safe,y+Math.sin(t*Math.PI*4)*size*.046));
          angle=(p.dir===1?Math.PI*(1-arc):Math.PI*arc)+.085*Math.sin(t*12);
          if(!index)angle=0;
          const {a,b}=p;
          // The cut follows the jaws, with a curved bite inside this strip only.
          const cut = offset => (p.dir>0 ? offset : 100-offset);
          const point = (dx,dy) => cut(dx)+'% '+dy+'%';
          const depth = Math.min(10,size*26/(p.right-p.left))*Math.sin(Math.PI*walk);
          const edge = walk*100;
          const lip = Math.min(100,edge+depth*.6);
          const rim = Math.max(0,edge-depth);
          const border = [point(rim,a),point(edge,lerp(a,b,.2)),point(lip,(a+b)/2),
            point(edge,lerp(a,b,.8)),point(rim,b),point(0,b),point(0,100),point(100,100),point(100,a)];
          style(p.el,{clipPath:'polygon('+border.join(',')+')'});
          if(progress>0 && progress<.96) dust.push({x:x+p.dir*size*(.25+Math.random()*.38),y:y+(Math.random()-.5)*Math.min(p.h,46),drift:Math.random()*26-13,w:2+Math.random()*7,time:clock,color:Math.random()<.6?'#8dcfc3':'#cbdadc'});
          draw(bite,0);
        }else{
          if(!finish) {finish={x,y,size,angle};tail.length=0;}
          const t=clamp((elapsed-last)/1320),mid=ease(clamp(t/.56));
          x=lerp(finish.x,width/2,mid);y=lerp(finish.y,height/2,mid);
          angle=finish.angle*(1-mid);
          size=finish.size*(1+mid*.35)+Math.hypot(width,height)*3*clamp((t-.48)/.52)**3;
          draw(Math.sin(t*Math.PI),clamp((t-.54)/.46));
          if(t>=1){location.assign(home.href);return;}
        }
      }
      frame=requestAnimationFrame(tick);
    }
    style(icon,{opacity:'0'});
    frame=requestAnimationFrame(tick);
  }
})();
