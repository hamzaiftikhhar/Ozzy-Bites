import { Facebook, Instagram, Youtube } from 'lucide-react';
import { siteConfig } from '@/config/site';

// Custom X icon component
const XIcon = ({ size = 18 }: { size?: number }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round"
  >
    <path d="M4 4l11.733 16h4.267l-11.733 -16z" />
    <path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772" />
  </svg>
);

interface SocialLinksProps {
  iconSize?: number;
  spacing?: string;
  iconColor?: string;
}

const SocialLinks = ({ iconSize = 18, spacing = "space-x-2", iconColor = "text-gray-600" }: SocialLinksProps) => {
  return (
    <div className={`flex ${spacing}`}>
      <a
        href={siteConfig.social.facebook}
        target="_blank"
        rel="noopener noreferrer"
        className={`${iconColor} hover:text-your-orange transition-colors`}
        aria-label="Facebook"
      >
        <Facebook size={iconSize} />
      </a>
      <a
        href={siteConfig.social.instagram}
        target="_blank"
        rel="noopener noreferrer"
        className={`${iconColor} hover:text-your-orange transition-colors`}
        aria-label="Instagram"
      >
        <Instagram size={iconSize} />
      </a>
      <a
        href={siteConfig.social.x}
        target="_blank"
        rel="noopener noreferrer"
        className={`${iconColor} hover:text-your-orange transition-colors`}
        aria-label="X (formerly Twitter)"
      >
        <XIcon size={iconSize} />
      </a>
      <a
        href={siteConfig.social.youtube}
        target="_blank"
        rel="noopener noreferrer"
        className={`${iconColor} hover:text-your-orange transition-colors`}
        aria-label="YouTube"
      >
        <Youtube size={iconSize} />
      </a>
    </div>
  );
};

export default SocialLinks;
