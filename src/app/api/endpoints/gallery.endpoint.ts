import {Injectable} from '@angular/core';
import {Observable, of} from 'rxjs';
import {GalleryPhotoResource} from '../models/gallery.model';

// TODO(M8): replace with `GET /gallery` once the content manager ships media
// — the page only reads through this endpoint, so the swap is local to here.
const PHOTOS: GalleryPhotoResource[] = [
  {
    id: 'all-stars-single-final-2025',
    imageUrl: '/images/news/all-stars-single-final-2025.jpg',
    alt: 'Player stretching for a smash during the All Stars singles final',
    caption: 'Match point in the men’s singles final',
    event: 'All Stars Singles Final Championship',
    year: 2025,
    collection: 'championships',
  },
  {
    id: 'all-stars-mixed-doubles-veterans',
    imageUrl: '/images/news/all-stars-mixed-doubles-veterans.jpg',
    alt: 'Veteran mixed doubles pair walking off court together',
    caption: 'Veterans mixed doubles final, Abuja',
    event: 'All Stars Mixed Doubles Veterans',
    year: 2025,
    collection: 'community',
  },
  {
    id: 'air-badminton-dubai-2025',
    imageUrl: '/images/news/team-nigeria-beach-badminton.jpg',
    alt: 'Team Nigeria players contesting a rally on the sand court',
    caption: 'Team Nigeria at Air Badminton Dubai',
    event: 'Air Badminton Dubai',
    year: 2025,
    collection: 'international',
  },
  {
    id: 'africa-para-badminton-abia-2025',
    imageUrl: '/images/news/africa-para-badminton-championship-2025.jpg',
    alt: 'Two para athletes mid-rally on an indoor court',
    caption: 'Africa Para Badminton Championship',
    event: 'Africa Para Badminton Championship',
    year: 2025,
    collection: 'para',
  },
];

@Injectable({providedIn: 'root'})
export class GalleryEndpoint {
  list(): Observable<{data: GalleryPhotoResource[]}> {
    return of({data: PHOTOS});
  }
}
