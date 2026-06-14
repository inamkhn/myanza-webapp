// data/mockPosts.ts
import { PostData } from "@/utils/types";

export const mockPosts: PostData[] = [
  {
    id: '1',
    user: {
      name: 'Floyd Miles',
      location: 'London, UK',
      avatar: '/images/profile.jpg',
    },
    content: 'Lorem ipsum dolor sit amet consectetur. Scelerisque vestibulum diam vel sed porttitor lectus.',
    postImage: '/images/common.jpg',
    likes: 112,
    comments: 16,
    shares: 5,
    timeAgo: '1 hr ago',
  },
  {
    id: '2',
    user: {
      name: 'Jenny Wilson',
      location: 'Paris, France',
      avatar: '/images/profile.jpg',
    },
    content: 'Vestibulum viverra nunc eget, aliquam sem in, feugiat odio.',
    postImage: '/icons/image00003.png',
    likes: 89,
    comments: 9,
    shares: 2,
    timeAgo: '2 hrs ago',
  },
  {
    id: '3',
    user: {
      name: 'Courtney Henry',
      location: 'Berlin, Germany',
      avatar: '/images/profile.jpg',
    },
    content: 'Mauris sed libero nec elit egestas dictum.',
    postImage: '/icons/image00003.png',
    likes: 65,
    comments: 12,
    shares: 3,
    timeAgo: '3 hrs ago',
  },
  {
    id: '4',
    user: {
      name: 'Ronald Richards',
      location: 'Rome, Italy',
      avatar: '/images/profile.jpg',
    },
    content: 'Curabitur dignissim, nisl sit amet gravida finibus.',
    postImage: '/icons/image00003.png',
    likes: 45,
    comments: 6,
    shares: 1,
    timeAgo: '5 hrs ago',
  },
  {
    id: '5',
    user: {
      name: 'Savannah Nguyen',
      location: 'Madrid, Spain',
      avatar: '/images/profile.jpg',
    },
    content: 'Ut vel mauris id velit pretium suscipit. Vivamus non suscipit justo.',
    postImage: '/icons/image00003.png',
    likes: 101,
    comments: 20,
    shares: 4,
    timeAgo: '8 hrs ago',
  },
];
