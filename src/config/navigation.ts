import { ACCESS_LEVELS } from '@/types';
import type { NavItem } from '@/types';

export const mainNavItems: NavItem[] = [
  {
    labelKey: 'nav.dashboard',
    href: '/dashboard',
    icon: 'LayoutDashboard',
    minAccessLevel: ACCESS_LEVELS.staff,
  },
  {
    // Leader portal: a Private / Independent retreat leader's own retreats and guests.
    // Superadmins see it too (level 7), to look at what a leader sees.
    labelKey: 'nav.myRetreats',
    href: '/dashboard/leader',
    icon: 'Mountain',
    minAccessLevel: 7,
    anyRole: ['retreat_leader'],
  },
  {
    labelKey: 'nav.people',
    href: '/dashboard/people',
    icon: 'Contact',
    minAccessLevel: ACCESS_LEVELS.staff,
    children: [
      { labelKey: 'nav.allPeople', href: '/dashboard/people' },
      { labelKey: 'nav.retreatLeaders', href: '/dashboard/people/retreat-leaders' },
      { labelKey: 'nav.team', href: '/dashboard/people/team' },
      { labelKey: 'nav.guests', href: '/dashboard/people/guests' },
    ],
  },
  {
    labelKey: 'nav.calendar',
    href: '/dashboard/calendar',
    icon: 'CalendarDays',
    minAccessLevel: ACCESS_LEVELS.staff,
  },
  {
    labelKey: 'nav.book',
    href: '/dashboard/book',
    icon: 'PlusCircle',
  },
  {
    labelKey: 'nav.bookingForm',
    href: '/dashboard/booking-form',
    icon: 'FileText',
    minAccessLevel: ACCESS_LEVELS.staff,
  },
  {
    labelKey: 'nav.bookings',
    href: '/dashboard/bookings',
    icon: 'CalendarCheck',
    minAccessLevel: ACCESS_LEVELS.staff,
  },
  {
    labelKey: 'nav.retreats',
    href: '/dashboard/retreats',
    icon: 'Mountain',
    minAccessLevel: ACCESS_LEVELS.staff,
  },
  {
    labelKey: 'nav.products',
    href: '/dashboard/products',
    icon: 'Package',
    minAccessLevel: ACCESS_LEVELS.staff,
    children: [
      { labelKey: 'nav.allProducts', href: '/dashboard/products' },
      { labelKey: 'nav.retreatWorkshops', href: '/dashboard/products/retreat-workshops' },
    ],
  },
  {
    labelKey: 'nav.rooms',
    href: '/dashboard/rooms',
    icon: 'Bed',
    minAccessLevel: ACCESS_LEVELS.staff,
  },
  {
    labelKey: 'nav.transactions',
    href: '/dashboard/transactions',
    icon: 'Receipt',
    minAccessLevel: ACCESS_LEVELS.staff,
  },
  {
    labelKey: 'nav.leads',
    href: '/dashboard/leads',
    icon: 'Users',
    minAccessLevel: ACCESS_LEVELS.staff,
  },
  {
    labelKey: 'nav.imageCollection',
    href: '/dashboard/images',
    icon: 'Images',
    minAccessLevel: ACCESS_LEVELS.admin,
    anyRole: ['visuals_manager', 'visuals_creative'],
    children: [
      { labelKey: 'nav.allImages', href: '/dashboard/images' },
      { labelKey: 'nav.galleries', href: '/dashboard/galleries' },
      { labelKey: 'nav.generateImage', href: '/dashboard/images/generate' },
    ],
  },
  {
    labelKey: 'nav.videoMaker',
    href: '/dashboard/video',
    icon: 'Clapperboard',
    minAccessLevel: ACCESS_LEVELS.admin,
    anyRole: ['visuals_manager'],
  },
  {
    labelKey: 'nav.experience',
    href: '/dashboard/incidentals/salesapp',
    icon: 'CalendarRange',
    minAccessLevel: ACCESS_LEVELS.staff,
    children: [
      { labelKey: 'nav.experienceDesk', href: '/dashboard/incidentals/salesapp' },
      { labelKey: 'nav.incFolios', href: '/dashboard/incidentals/folios' },
      { labelKey: 'nav.incRestaurant', href: '/dashboard/incidentals/restaurant' },
      { labelKey: 'nav.experienceGifts', href: '/dashboard/incidentals/giftshop' },
      { labelKey: 'nav.incTransport', href: '/dashboard/incidentals/transportation' },
      { labelKey: 'nav.incSpa', href: '/dashboard/incidentals/spa' },
      { labelKey: 'nav.incTours', href: '/dashboard/incidentals/tours' },
      { labelKey: 'nav.incActivities', href: '/dashboard/incidentals/activities' },
      { labelKey: 'nav.experienceSpa', href: '/dashboard/incidentals/spa-schedule' },
      { labelKey: 'nav.experienceExcursions', href: '/dashboard/incidentals/suppliers' },
    ],
  },
  {
    labelKey: 'nav.smmTracking',
    href: '/smm_tracking',
    icon: 'TrendingUp',
    minAccessLevel: ACCESS_LEVELS.manager,
  },
  {
    labelKey: 'nav.users',
    href: '/dashboard/users',
    icon: 'UserCog',
    minAccessLevel: ACCESS_LEVELS.admin,
  },
  {
    labelKey: 'nav.settings',
    href: '/dashboard/settings',
    icon: 'Settings',
    minAccessLevel: ACCESS_LEVELS.admin,
  },
];
