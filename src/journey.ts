// The route: one day across the city, one space per act. Each ends at a window, a postmark and a line of Mina's letter.
import type { ZoneId } from './types.ts';

export interface Act { id: string; name: string; place: string; time: string; zone: ZoneId; line: string }
export const ACTS: Act[] = [
  { id: 'bedroom', name: 'Out of the window', place: 'Mina’s window', time: '6:10 AM', zone: 'rooftop', line: 'Dear Grandma, the post is on strike, so I folded this one myself.' },
  { id: 'street', name: 'The loud street', place: 'Marrow Street', time: '8:05 AM', zone: 'street', line: 'Our street is loud today. You would have told it to hush.' },
  { id: 'office', name: 'Ninth floor', place: 'Ninth Floor', time: '10:30 AM', zone: 'office', line: 'Dad works up here. If he looks up he will see you a letter going by.' },
  { id: 'lightwell', name: 'The light well', place: 'The Light Well', time: '12:20 PM', zone: 'lightwell', line: 'The pigeons you named are still here. They are still rude.' },
  { id: 'library', name: 'Reading room', place: 'City Library', time: '5:40 PM', zone: 'library', line: 'I still have the book you lent me. I am reading the last chapter slowly.' },
  { id: 'under', name: 'Under the city', place: 'Line 4, Downtown', time: '7:15 PM', zone: 'subway', line: 'You can’t come to the city this year, so I am sending the city to you.' },
  { id: 'night', name: 'Grandma’s window', place: 'Grandma’s', time: '9:00 PM', zone: 'nightroof', line: 'Leave the window open. Love, Mina.' },
];
/** Acts whose space is built and shipped, in route order. */
export const BUILT = ['bedroom', 'office', 'library', 'night'];
export const ROUTE = ACTS.filter((a) => BUILT.includes(a.id));
