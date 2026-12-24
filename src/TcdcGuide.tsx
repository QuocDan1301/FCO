import { mBp } from './CtpDraft';
import { TCDC_DRAFT } from './TcdcPick';
import { TCDC_ROUND, TCDC_SHOP } from './tcdc-prizes';

// HƯỚNG DẪN CHƠI Thăng cấp đỉnh cao — chép theo 5 ảnh người dùng gửi 2026-12-24, đổi cho khớp game: chỉ FC (bỏ MC), lượt miễn phí từ trận thắng GLXH,
// trần Tuyển chọn 96M BP (300M trước khi giảm 100 lần), quà vào kho ngay, mốc Shop theo bảng quà thật. Số liệu Tuyển chọn / Shop lấy từ hằng số để chữ luôn khớp cơ chế.
export const TCDC_COST = { first: 10, 1: 20, 10: 190, 50: 900, 100: 1800 } as const;
const fmt = (n: number) => n.toLocaleString('vi-VN');
const TURNS = ['đầu tiên', 'thứ 2', 'thứ 3', 'thứ 4 trở đi'];
const SHOP = TCDC_SHOP.map(g => g.rounds * TCDC_ROUND);
const BADGE = (TCDC_SHOP.find(g => g.name.startsWith('Huy Hiệu'))?.rounds ?? 0) * TCDC_ROUND;

export default function TcdcGuide() {
  const cap = mBp(TCDC_DRAFT.cap);
  return <>
    <p>Không khí Giáng sinh đang đến gần, cũng là lúc Thăng Cấp Đỉnh Cao trở lại với phiên bản đặc biệt dành cho mùa lễ hội cuối năm. Vẫn là những tính năng và cơ chế chơi quen thuộc, nhưng hệ thống phần thưởng lần này đã được làm mới với nhiều phần quà hấp dẫn. Ngay bây giờ hãy cùng khám phá nhé!</p>
    <h3>1. THỜI GIAN DIỄN RA SỰ KIỆN</h3>
    <p>Từ 24/12/2026 đến 02/01/2027</p>
    <h3>2. HƯỚNG DẪN CHƠI</h3>
    <p>Mỗi lượt chơi sẽ mang đến phần thưởng ngẫu nhiên cùng Điểm Tích Lũy tương ứng. Phí tham gia như sau:</p>
    <ul>
      <li>{TCDC_COST.first} FC - Lượt chơi đầu tiên</li>
      <li>{TCDC_COST[1]} FC - 1 Lượt</li>
      <li>{TCDC_COST[10]} FC - 10 Lượt</li>
      <li>{TCDC_COST[50]} FC - 50 Lượt</li>
      <li>{TCDC_COST[100]} FC - 100 Lượt</li>
    </ul>
    <p>Cách nhận lượt chơi miễn phí: Các HLV cần hoàn thành 1 trận thắng Xếp hạng giả lập (GLXH) để nhận 1 lượt chơi miễn phí (Mỗi ngày = 1 lượt)</p>
    <p>*Lưu ý:</p>
    <ul>
      <li>Phải ấn Nhận nhiệm vụ trước khi làm nhiệm vụ để hệ thống xác nhận cho bạn.</li>
      <li>Nhiệm vụ sẽ reset mỗi ngày</li>
    </ul>
    <h3>3. CÁC TÍNH NĂNG TRONG TRÒ CHƠI</h3>
    <p>Khi tham gia lượt chơi: Các HLV sẽ nhận được 01 phần quà ngẫu nhiên tại cấp hiện tại và số Điểm Tích Lũy tương ứng. Điểm Tích Lũy: Được cộng dồn xuyên suốt thời gian diễn ra sự kiện và dùng để thăng cấp, nhận quà tích lũy cũng như tham gia các tính năng đặc biệt của sự kiện.</p>
    <p>Hệ Thống Thăng Cấp: Khi đạt đủ số Điểm Tích Lũy yêu cầu, HLV sẽ tự động thăng lên cấp tiếp theo và không bị giảm cấp từ Cấp 1 đến Cấp 8.</p>
    <p>Thẻ cơ hội: Nhận tại mốc quà tích lũy 200 điểm. Khi sử dụng, hệ thống sẽ hiển thị đồng thời 2 bộ quà và HLV được quyền lựa chọn 1 trong 2 bộ quà đó để nhận phần thưởng mong muốn.</p>
    <p>Thẻ khí vận: Nhận tại mốc quà tích lũy 500 điểm. Khi sử dụng, HLV có thể loại bỏ trước 1 vị trí quà không mong muốn cho lượt chơi tiếp theo, qua đó gia tăng cơ hội nhận được những phần thưởng phù hợp hơn.</p>
    <p>Vòng quay đặc biệt: Đây là tính năng để các HLV rinh thêm những phần quà ưu đãi cực hấp dẫn sau các lượt chơi tại sự kiện</p>
    <p>Cách nhận lượt quay: Tương ứng với 5 lượt chơi FC tại sự kiện, bạn sẽ được nhận 1 lượt quay để quay Vòng Quay Đặc Biệt</p>
    <p>Lưu ý: Giới hạn chỉ 10 mốc nhận được lượt quay. Ở mốc thứ 10, bạn sẽ được nhận thêm 1 lượt quay (tức: nhận 2 lượt quay ở mốc thứ 10)</p>
    <p>Đua top: chia 2 đợt, đợt 1 từ 0h 24/12 đến 23h 28/12, đợt 2 từ 0h 29/12/2026 đến 23h 02/01/2027. Mỗi đợt xếp hạng riêng theo điểm kiếm được trong đợt, 10 HLV cao điểm nhất nhận quà theo hạng trong mục Quà từ Admin. Bằng điểm thì HLV đạt trước xếp trên</p>
    <p>Tuyển chọn cầu thủ, đây là nơi để các HLV chọn ra những cầu thủ yêu thích bằng cách sử dụng huy hiệu thăng cấp tại mốc {fmt(BADGE)} điểm</p>
    <ul>
      {TCDC_DRAFT.sizes.map((n, i) => <li key={i}>Ở lượt mở {TURNS[i]}: Các HLV {i ? 'chỉ cần' : 'cần phải'} chọn đủ {n} cầu thủ theo quy định mùa &amp; cấp thẻ (Tổng giá trị không vượt quá {cap} BP)</li>)}
    </ul>
    <p>Mẹo: Các HLV chọn các cầu thủ có giá trị tương đương nhau để tăng cơ hội mở ra công bằng hơn. Nếu bạn chọn cầu thủ có giá quá chênh lệch, cầu thủ đắt hơn sẽ có tỷ lệ xuất hiện thấp hơn rõ rệt.</p>
    <p>*Lưu ý:</p>
    <ul>
      <li>Quà được gửi vào kho ngay khi nhận</li>
      <li>Ấn phím F5 để được cập nhật điểm và FC</li>
      <li>Mỗi lượt chơi tại sự kiện sẽ tích lũy thêm 1 FC vào giải Ultimate Prize</li>
      <li>Nếu có một HLV trúng giải Mini Prize, số FC đó sẽ trừ trực tiếp vào giải Ultimate Prize</li>
      <li>Để được chọn các phần quà tại mốc {fmt(Math.min(...SHOP))} điểm -&gt; {fmt(Math.max(...SHOP))} điểm, các HLV cần phải đạt được số điểm tích lũy tương ứng và số lần có thể chọn quà phải đạt tối thiểu là 1</li>
    </ul>
  </>;
}
