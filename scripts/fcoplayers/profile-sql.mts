// In bảng dự phòng fco_stat_profile_groups (SQL) từ src/player-real-stats.json — dùng khi viết migration; test tests/real-stats.test.ts so khớp.
import { profileGroups } from '../../src/player-stats';
const rows = Object.entries(profileGroups()).map(([profile, g]) => `      when '${profile}' then array[${g.join(', ')}]::double precision[]`);
console.log(rows.join('\n'));
