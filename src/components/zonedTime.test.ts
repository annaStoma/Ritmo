import { describe, expect, it } from 'vitest';
import { formatOffset, getOffsetMinutes, getZonedNow, isTimeZone } from './zonedTime';
import { CITIES } from './timeZoneCities';

const winter = new Date('2027-01-02T20:30:00Z');
const summer = new Date('2027-07-02T12:00:00Z');

describe('время в выбранном поясе', () => {
  it('дата тоже своя: в Индонезии уже завтра', () => {
    expect(getZonedNow('Europe/Moscow', winter)).toEqual({ date: '2027-01-02', time: '23:30' });
    expect(getZonedNow('Asia/Makassar', winter)).toEqual({ date: '2027-01-03', time: '04:30' });
    expect(getZonedNow('America/New_York', winter)).toEqual({ date: '2027-01-02', time: '15:30' });
  });

  it('полночь это 00:00, а не 24:00', () => {
    const midnight = new Date('2027-01-02T21:00:00Z');
    expect(getZonedNow('Europe/Moscow', midnight)).toEqual({ date: '2027-01-03', time: '00:00' });
  });

  it('летнее время учитывается само', () => {
    expect(formatOffset('Europe/Madrid', winter)).toBe('UTC+1');
    expect(formatOffset('Europe/Madrid', summer)).toBe('UTC+2');
    expect(getZonedNow('Europe/Madrid', summer).time).toBe('14:00');
  });

  it('смещения бывают нулевые, дробные, двузначные и отрицательные', () => {
    expect(formatOffset('Europe/London', winter)).toBe('UTC+0');
    expect(formatOffset('Asia/Kolkata', winter)).toBe('UTC+5:30');
    expect(formatOffset('Asia/Vladivostok', winter)).toBe('UTC+10');
    expect(formatOffset('America/New_York', winter)).toBe('UTC-5');
    expect(getOffsetMinutes('Asia/Kolkata', winter)).toBe(330);
    expect(getOffsetMinutes('America/New_York', winter)).toBe(-300);
    expect(getOffsetMinutes('Europe/London', winter)).toBe(0);
  });

  it('все города списка существуют и не повторяются', () => {
    const zones = CITIES.map(([zone]) => zone);
    expect(zones.filter((zone) => !isTimeZone(zone))).toEqual([]);
    expect(new Set(zones).size).toBe(zones.length);
    expect(isTimeZone('Нет/Такого')).toBe(false);
  });
});
