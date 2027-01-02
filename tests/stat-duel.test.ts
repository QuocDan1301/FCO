import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { duels, field, keepers, points, winner, TOTAL } from '../src/stat-duel.ts';
import { createDuelPool, duelCatalog, DUEL_HIDDEN_TIERS } from '../src/stat-duel-pool.ts';
import { localRun, serverRun, TURN_MS, type DuelServer } from '../src/stat-duel-run.ts';
import { sendDuelCards } from '../src/catalog-sync.ts';
import { isCustomCard } from '../src/custom-cards.ts';
import { allStats } from '../src/player-stats.ts';
import { getPlayer, MAX_LEVEL, ovr, TIERS } from '../src/game.ts';

const pool = createDuelPool();

test('Đủ mùa thẻ trừ mùa tạm ẩn, có ảnh và loại thẻ riêng',()=>{
  assert.deepEqual([...DUEL_HIDDEN_TIERS],['anniv']);
  assert.deepEqual(new Set(pool.cards.map(p=>p.tier)),new Set(TIERS.filter(t=>!DUEL_HIDDEN_TIERS.includes(t))));
  assert.ok(duelCatalog(pool).every(r=>r[1]!=='anniv'),'không gửi lên máy chủ');
  assert.ok(pool.cards.every(p=>p.portrait && p.flag && p.season && !isCustomCard(p.id)));
});

test('Đấu trí chỉ số dùng 20 người khác nhau, chỉ số không hòa, không so thủ môn với cầu thủ sân',()=>{
  let seed = 87;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for(let i=0;i<300;i++){
    const rows=duels(pool,random);
    assert.equal(rows.length,TOTAL);
    assert.equal(new Set(rows.flatMap(r=>r.pair.map(p=>p.id))).size,TOTAL*2);
    const cards=rows.flatMap(r=>r.pair);
    assert.equal(new Set(cards.map(p=>p.name)).size,TOTAL*2);
    assert.equal(new Set(cards.map(p=>p.tier)).size,TOTAL*2);
    assert.equal(new Set(cards.map(p=>p.level)).size,MAX_LEVEL);
    assert.equal(new Set(rows.map(r=>r.stat)).size,TOTAL);
    assert.equal(rows.filter(r=>r.pair.every(p=>p.position==='GK')).length,1);
    rows.forEach((r,n)=>{
      assert.notEqual(r.pair[0].level,r.pair[1].level);
      for(const p of r.pair){
        const overall=ovr({playerId:p.id,level:p.level});
        assert.equal(p.overall,overall);
        assert.equal(p.stats[r.stat],allStats(getPlayer({playerId:p.id}),overall).find(x=>x.name===r.stat)!.value);
      }
      const [a,b]=r.pair.map(p=>p.stats[r.stat]);
      assert.equal(r.pair[0].position==='GK',r.pair[1].position==='GK');
      assert.ok(a!==b && Number.isFinite(a+b));
      assert.equal(winner(r),a>b?0:1);
      if(n>=7) assert.ok(Math.abs(a-b)<=3);
    });
  }
});
test('Thưởng chuỗi tối đa 200 điểm trước nhân đôi',()=>{
  assert.equal(points(0,false),100);
  assert.equal(points(1,true),240);
  assert.equal(points(9,false),200);
  assert.equal(points(9,true),400);
  assert.equal(points(0,false,7950),179);assert.equal(points(9,true,10000),600);assert.equal(points(2,false,-5),140);
});

test('Giao diện: chờ ảnh rồi mới hỏi chỉ số và tính giờ, bảng Cách chơi nằm giữa, trong game hiện nguyên thẻ',()=>{
  const src=(f:string)=>readFileSync(new URL(`../src/${f}`,import.meta.url),'utf8');
  const ui=src('StatDuel.tsx');
  assert.match(ui,/image\.decode\(\);\}\)\)\.then\(ready\)/,'ảnh xong mới gọi ask');
  assert.match(ui,/const ticking = playing && !!turn\.stat && !grade && !busy && !failed;/);
  assert.match(src('StatDuelPage.tsx'),/renderCard\(\{uid:`duel-/);
  assert.match(src('App.tsx'),/<StatDuelPage server=\{online \? duelServer : undefined\} renderCard=\{card => <PlayerCard card=\{card\}\/>\}/);
  assert.match(src('stat-duel.css'),/\.tfcduel-rules\{margin:auto/);
});

test('Bảng chỉ số gửi lên máy chủ: đủ thẻ, cộng OVR ra đúng chỉ số trong game, tên chỉ số khớp SQL',()=>{
  const rows=duelCatalog(pool);
  assert.equal(rows.length,pool.cards.length);
  rows.forEach(([id,tier,deltas],i)=>{
    const card=pool.cards[i], names=card.position==='GK'?keepers:field;
    assert.equal(id,card.id);assert.equal(tier,card.tier);assert.equal(deltas.length,names.length);
    if(i%23) return;
    for(const level of [1,8,16]){
      const p=pool.atLevel(card,level);
      names.forEach((n,k)=>assert.equal(Math.max(1,p.overall+deltas[k]),p.stats[n],`${id} ${n}`));
    }
  });
  const sql=readFileSync(new URL('../supabase/migrations/202701020005_fco_stat_duel_board.sql',import.meta.url),'utf8');
  const [gk,out]=[...sql.slice(sql.indexOf('function public.fco_duel_names')).matchAll(/array\[([^\]]+)\]/g)].slice(0,2).map(m=>m[1].match(/'([^']+)'/g)!.map(x=>x.slice(1,-1)));
  assert.deepEqual(gk,keepers);assert.deepEqual(out,field);
});

test('Thưởng tốc độ trên máy chủ giống trong game',()=>{
  const sql=readFileSync(new URL('../supabase/migrations/202701020006_fco_stat_duel_speed.sql',import.meta.url),'utf8');
  assert.match(sql,/gain := \(100 \+ least\(r\.streak, 5\) \* 20 \+ \(10000 - took\) \/ 100\) \* case when twice then 2 else 1 end;/);
});

test('Chơi thử: tính điểm, nhân đôi một lần, gọi lại không thêm giờ và không tính hai lần',async()=>{
  let seed=5,t=0;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  const game=localRun(pool,random,()=>t);
  let {pair}=await game.start(),sum=0,last;
  for(let n=0;n<TOTAL;n++){
    const q=await game.ask(n);t+=2000;
    assert.equal(q.left,TURN_MS);assert.equal((await game.ask(n)).left,TURN_MS-2000);
    const win=pair[0].stats[q.stat]>pair[1].stats[q.stat]?0:1;
    last=await game.answer(n,win,n>=8);
    assert.equal(await game.answer(n,win?0:1,false),last);
    sum+=last.gain;if(last.next)pair=last.next;
  }
  assert.equal(sum,1700+10*80+(200+80),'mỗi lượt còn 8 giây: +80, lượt nhân đôi ×2');assert.equal(last!.end!.ms,20000);assert.equal(last!.next,null);
});

test('Ván tính BXH: gửi đúng mã ván, đọc thẻ theo mã, thẻ lạ thì báo tải lại trang',async()=>{
  const [a,b]=pool.cards, calls:unknown[][]=[];
  const server={start:async()=>({run:'r1',pair:[[a.id,3],[b.id,9]],best:700}),ask:async(...x:unknown[])=>(calls.push(x),{stat:'Tốc độ',left:9800}),
    answer:async(...x:unknown[])=>(calls.push(x),{values:[120,118],gain:100,score:100,next:[[-1,1],[a.id,1]],end:null}),board:async()=>null} as unknown as DuelServer;
  const game=serverRun(pool,server),s=await game.start();
  assert.deepEqual(s.pair.map(p=>[p.id,p.level]),[[a.id,3],[b.id,9]]);assert.equal(s.best,700);
  await game.ask(0);await assert.rejects(game.answer(0,1,true),/tải lại trang/);
  assert.deepEqual(calls,[['r1',0],['r1',0,1,true]]);
});

test('Đồng bộ dữ liệu gửi kèm bảng chỉ số Đấu trí, chia phần vừa phải',async()=>{
  const rows=duelCatalog(pool),sent:unknown[]=[];let parts=0;
  await sendDuelCards(rows,async(_l,fn,args)=>{assert.equal(fn,'fco_admin_duel_cards');parts++;sent.push(...args.p_rows as unknown[]);});
  assert.equal(sent.length,rows.length);assert.ok(parts<=3,`${parts} phần`);
});
