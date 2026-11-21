import moment from 'moment';
import type { DateFormatter } from '../../src/core/dates';

export const testFormatter: DateFormatter = {
  format: (iso, fmt) => moment(iso, 'YYYY-MM-DD', true).format(fmt),
  parse: (text, fmt) => {
    const m = moment(text, fmt, true);
    return m.isValid() ? m.format('YYYY-MM-DD') : null;
  },
};
