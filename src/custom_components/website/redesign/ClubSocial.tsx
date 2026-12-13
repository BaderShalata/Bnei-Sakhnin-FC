"use client";
import {Facebook, Instagram} from 'lucide-react';
import {useClub} from './ClubUI';
import './social.css';
export default function ClubSocial(){const {lng}=useClub();const label=lng==='heb'?'עקבו אחרינו':lng==='eng'?'Follow the club':'تابعوا النادي';return <section className="club-social" aria-label={label}><strong>{label}</strong><div><a href="https://www.facebook.com/sakhnin.fc/" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Facebook size={21}/><span>Facebook</span></a><a href="https://www.instagram.com/sakhnin.fc/" target="_blank" rel="noopener noreferrer" aria-label="Instagram"><Instagram size={21}/><span>Instagram</span></a></div></section>}
