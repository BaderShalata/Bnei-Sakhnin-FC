import type {MetadataRoute} from 'next';
export default function robots():MetadataRoute.Robots{return {rules:{userAgent:'*',allow:'/',disallow:['/api/','/*/admin-panel/']},sitemap:'https://sakhninfc.com/sitemap.xml'}}
