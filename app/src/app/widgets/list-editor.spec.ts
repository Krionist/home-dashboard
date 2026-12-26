import { options, toDevice } from './list-editor';

const st = (friendly_name: string, device_class?: string) => ({ attributes: { friendly_name, device_class } } as never);
const e = {
  'sensor.my_watch_battery_level': st('My Watch Battery level', 'battery'),
  'sensor.my_watch_battery_state': st('My Watch Battery state'),
  'sensor.my_watch_charger_type': st('My Watch Charger type'),
  'sensor.garage_temp_battery': st('Garázs elem', 'battery'),
  'climate.ac': st('Klíma'),
};

describe('list editor helpers', () => {
  it('derives state, charger and kind from the level sensor', () => {
    expect(toDevice('sensor.my_watch_battery_level', e)).toEqual({
      name: 'My Watch', kind: 'watch', level: 'sensor.my_watch_battery_level',
      state: 'sensor.my_watch_battery_state', charger: 'sensor.my_watch_charger_type',
    });
    expect(toDevice('sensor.garage_temp_battery', e)).toEqual({ name: 'Garázs elem', level: 'sensor.garage_temp_battery', state: '' });
  });
  it('offers only matching, unused entities', () => {
    expect(options('climate', e, []).map(o => o.id)).toEqual(['climate.ac']);
    expect(options('devices', e, ['sensor.my_watch_battery_level']).map(o => o.id)).toEqual(['sensor.garage_temp_battery']);
    expect(options('ha-entities', e, []).length).toBe(5);
  });
});
