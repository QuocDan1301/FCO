import { mBp } from './CtpDraft';
import { seasons, type Tier } from './game';
import { TCSS_DRAFT } from './TcssPick';

// Nội dung HƯỚNG DẪN sự kiện Tuyển chọn siêu sao — chép theo 5 ảnh hướng dẫn người dùng gửi 2026-12-18 ("Cập nhật hướng dẫn và điều chỉnh cơ chế"),
// đổi cho khớp game: chỉ FC (bỏ MC), lượt miễn phí từ trận thắng GLXH, gói +2 cấp (JVA / CC All +11 → +13), mùa RMA chưa có nên không nhắc.
// Giá lượt lấy từ TCSS_COST (TcssPage), luật Tuyển chọn từ TCSS_DRAFT (TcssPick) để chữ luôn khớp cơ chế.
type Cost = { first: number; 1: number; 10: number; 50: number; 100: number };
const fmt = (n: number) => n.toLocaleString('vi-VN');

// Phần Tuyển chọn cầu thủ: dùng cả trong Hướng dẫn và hộp "Chi tiết" của mục Tuyển chọn — bố cục theo 4 ảnh mẫu người dùng gửi 2026-12-18
// (TỰ CHỌN SIÊU SAO: điều kiện, cách chọn, mẹo, bảng số cầu thủ theo lượt, bảng mùa & cấp thẻ, lưu ý). Số liệu lấy từ TCSS_DRAFT để luôn khớp cơ chế.
// Mã mùa ngắn như mẫu (PRM, MDL, FCA, ICONTM); mùa khác dùng nhãn seasons của game.
const SHORT: Partial<Record<Tier, string>> = { prm: 'PRM', mdl: 'MDL', amb: 'FCA', eternal: 'ICONTM', origin: 'NO7' };
const seasonCode = (t: string) => SHORT[t as Tier] ?? seasons[t as Tier] ?? t.toUpperCase();
const TURN = ['Lần 1', 'Lần 2', 'Lần 3', 'Lần 4 trở đi'];
export function TcssDraftRules() {
  const rows = Object.entries(TCSS_DRAFT.levels).sort((a, b) => b[1] - a[1]);
  return <div className="tcss-draft-doc">
    <h3>Điều kiện mở tính năng</h3>
    <p>Để sử dụng tính năng này, bạn cần đạt Huy hiệu Tuyển Chọn – đổi từ mốc {fmt(12600)} điểm trong sự kiện.</p>
    <h3>Tự tay chọn cầu thủ yêu thích!</h3>
    <p>Chọn cầu thủ theo quy định mùa &amp; cấp thẻ</p>
    <p>Tổng giá trị không vượt quá {mBp(TCSS_DRAFT.cap)} BP</p>
    {TCSS_DRAFT.uncapped?.length ? <p>F. Rijkaard mùa EL được chọn ngoài giới hạn: không tính vào tổng giá trị (tỷ lệ mở vẫn theo giá thật nên rất hiếm).</p> : null}
    <p>Giá càng thấp → Tỷ lệ mở càng cao</p>
    <h3>Mẹo</h3>
    <p>Hãy chọn các cầu thủ có giá trị tương đương nhau để tăng cơ hội mở ra công bằng hơn.</p>
    <p>Nếu bạn chọn cầu thủ có giá quá chênh lệch, cầu thủ có giá thấp hơn sẽ có tỷ lệ xuất hiện cao hơn rõ rệt.</p>
    <h3>Càng chơi nhiều – Càng lời to!</h3>
    <table className="tcss-draft-table">
      <thead><tr><th>Lượt chơi</th><th>Số cầu thủ cần chọn</th><th>Tổng giá trị tối đa</th></tr></thead>
      <tbody>{TCSS_DRAFT.sizes.map((n, i) => <tr key={i}><td>{TURN[i]}</td><td>{n} cầu thủ</td><td>{mBp(TCSS_DRAFT.cap)}</td></tr>)}</tbody>
    </table>
    <p>Chơi càng nhiều lượt → Chọn ít cầu thủ hơn → Tăng cơ hội nhận cầu thủ chất lượng cao!</p>
    <h3>Danh sách Mùa &amp; Cấp thẻ áp dụng</h3>
    <table className="tcss-draft-table">
      <thead><tr><th>Mùa thẻ</th><th>Cấp thẻ</th></tr></thead>
      <tbody>{rows.map(([tier, lv]) => <tr key={tier}><td>{seasonCode(tier)}</td><td>{lv}</td></tr>)}</tbody>
    </table>
    <p className="tcss-draft-note">*Lưu ý quan trọng:</p>
    <ul>
      <li>Tổng giá trị tính theo giá thị trường lúc tuyển chọn; mỗi lần tuyển chọn dùng 1 Huy hiệu và nhận ngẫu nhiên 1 cầu thủ trong nhóm đã chọn.</li>
      <li>Chỉ được chọn cầu thủ thuộc mùa &amp; cấp thẻ hợp lệ.</li>
    </ul>
  </div>;
}

export default function TcssGuide({ cost }: { cost: Cost }) {
  return <div className="tcss-guide-doc">
    <p>Tiếp nối không khí sôi động của các sự kiện trước, <b>Tuyển Chọn Siêu Sao</b> chính thức ra mắt, mang đến thêm nhiều phần thưởng giá trị để các HLV chinh phục. Nổi bật trong số đó là các Gói thẻ cộng Bạch Kim như JVA All (+13) và CC All (+13), hứa hẹn mang đến những sự bổ sung chất lượng cho đội bóng trong mơ của các HLV!</p>
    <h3>Thời gian diễn ra:</h3>
    <p>Từ 18/12/2026 đến 23/12/2026</p>
    <h3>HƯỚNG DẪN CHƠI:</h3>
    <ul>
      <li>{fmt(cost.first)} FC - Lượt chơi đầu tiên</li>
      <li>{fmt(cost[1])} FC - 1 Lượt</li>
      <li>{fmt(cost[10])} FC - 10 Lượt</li>
      <li>{fmt(cost[50])} FC - 50 Lượt</li>
      <li>{fmt(cost[100])} FC - 100 Lượt</li>
    </ul>
    <p>Cách nhận lượt chơi miễn phí: Các HLV cần hoàn thành <b>1 trận thắng Xếp hạng giả lập (GLXH)</b> để nhận 10 lượt chơi miễn phí (Mỗi ngày 1 lần = 10 lượt).</p>
    <p className="tcss-guide-note">*Lưu ý:</p>
    <ul>
      <li>Phải ấn <b>Nhận nhiệm vụ</b> trước khi làm nhiệm vụ để hệ thống xác nhận cho bạn.</li>
      <li>Nhiệm vụ sẽ reset mỗi ngày.</li>
    </ul>
    <h3>CÁC TÍNH NĂNG TRONG TRÒ CHƠI</h3>
    <p>Khi chơi, cầu thủ số 7 sút đến một cầu thủ bất kỳ để chọn ra 1 phần quà ngẫu nhiên từ cầu thủ đó, cụ thể:</p>
    <ul>
      <li>Khi sút ra bóng thường (màu vàng): Các HLV sẽ nhận được 1 phần quà ngẫu nhiên.</li>
      <li>Khi sút ra bóng X2 (màu tím): Các HLV sẽ được nhận gấp đôi phần quà nhận được.</li>
      <li>Khi sút ra bóng FREE (màu vàng): Các HLV sẽ nhận được 1 phần quà ngẫu nhiên và 1 lượt chơi miễn phí.</li>
      <li>Khi bóng sút trúng cầu thủ siêu phẩm (Vàng): Các HLV sẽ nhận được giải FC từ Ultimate Prize hoặc Mini Prize.</li>
      <li><b>Thẻ cơ hội</b> (sở hữu tại mốc 250 điểm): Cùng một lượt chơi (1/10/50/100 lượt) hiện 2 phần quà, chọn 1 bên quà mà các HLV mong muốn nhận nhất (Chọn 1 trong 2 lần quay).</li>
      <li><b>Thẻ khí vận</b> (sở hữu tại mốc 550 điểm): Chọn 2 cầu thủ để loại bỏ quà nhận được ở lần chơi tiếp theo. (Chỉ định 5/7 cầu thủ muốn nhận)</li>
    </ul>
    <p><b>Vòng quay đặc biệt:</b> Đây là tính năng để các HLV rinh thêm những phần quà ưu đãi cực hấp dẫn sau mỗi lượt sút của cầu thủ siêu sao.</p>
    <ul>
      <li>Cách nhận lượt quay: Tương ứng với 5 lượt chơi bằng FC Tuyển Chọn Siêu Sao, bạn sẽ được nhận 1 lượt quay để quay Vòng Quay Đặc Biệt.</li>
      <li>Lưu ý: Giới hạn chỉ 10 mốc nhận được hộp quà. Ở mốc thứ 10, bạn sẽ được nhận thêm 1 lượt quay (tức: nhận 2 lượt quay ở mốc thứ 10).</li>
    </ul>
    <TcssDraftRules/>
    <p className="tcss-guide-note">*Lưu ý:</p>
    <ul>
      <li>Quà được gửi vào kho ngay khi nhận.</li>
      <li>Tải lại trang (F5) để được cập nhật điểm và FC.</li>
      <li>Mỗi lượt chơi tại sự kiện sẽ tích lũy thêm 1 FC vào giải Ultimate Prize.</li>
      <li>Nếu có một HLV trúng giải Mini Prize, số FC đó sẽ trừ trực tiếp vào giải Ultimate Prize.</li>
      <li>Để được chọn các phần quà tại mốc 9.000 điểm → 36.000 điểm, các HLV cần phải đạt được số điểm tích lũy tương ứng và số lần có thể chọn quà phải đạt tối thiểu là 1.</li>
    </ul>
  </div>;
}
