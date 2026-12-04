import {Injectable} from '@angular/core';
import {Observable, of} from 'rxjs';
import {NewsArticleResource} from '../models/news.model';

const ARTICLES: NewsArticleResource[] = [
  {
    slug: 'all-stars-mixed-doubles-veterans',
    category: 'Feature Development',
    publishedAt: '24 Jan',
    title: 'ALL STARS MIXED DOUBLES VETERANS ABUJA',
    coverImageUrl: '/images/news/all-stars-mixed-doubles-veterans.jpg',
    summary: 'Veteran players take to the court for the All Stars mixed doubles event in Abuja.',
    content: 'The featured story highlights the All Stars mixed doubles event for veteran players in Abuja.',
  },
  {
    slug: 'team-nigeria-beach-badminton-dubai-2025',
    category: 'Air Badminton Dubai 2025',
    publishedAt: '10 Dec',
    title: 'TEAM NIGERIA BEACH BADMINTON: BRILLIANT PERFORMANCE IN DUBAI 2025',
    coverImageUrl: '/images/news/team-nigeria-beach-badminton.jpg',
    summary: 'Team Nigeria delivered a brilliant performance at the Air Badminton event in Dubai 2025.',
    content: 'The beach badminton team represented Nigeria in Dubai, as shown in the latest story.',
  },
  {
    slug: 'all-stars-single-final-championship-2025',
    category: 'Active Badminton',
    publishedAt: '24 Jan',
    title: 'ALL STARS SINGLE FINAL CHAMPIONSHIP 2025',
    coverImageUrl: '/images/news/all-stars-single-final-2025.jpg',
    summary: 'The 2025 All Stars singles final showcases the championship title match.',
    content: 'Players competed in the All Stars Single Final Championship in 2025.',
  },
  {
    slug: 'africa-para-badminton-championship-2025',
    category: 'Abia State Tournament',
    publishedAt: '24 Oct',
    title: 'AFRICA PARA BADMINTON CHAMPIONSHIP 2025',
    coverImageUrl: '/images/news/africa-para-badminton-championship-2025.jpg',
    summary: 'The Africa Para Badminton Championship brought athletes together in Abia State in 2025.',
    content: 'Athletes gathered in Abia State for the Africa Para Badminton Championship 2025.',
  },
];

@Injectable({providedIn: 'root'})
export class NewsEndpoint {
  list(): Observable<{data: NewsArticleResource[]}> {
    return of({data: ARTICLES});
  }

  details(slug: string): Observable<{data: NewsArticleResource | null}> {
    return of({data: ARTICLES.find((article) => article.slug === slug) ?? null});
  }
}
