import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase';
import { Home, Users, Bell, MessageCircle, Bookmark, Search, Plus, Image as ImageIcon, Smile, ThumbsUp, MessageSquare, Share2, MoreHorizontal, Globe2, Compass, Settings, Send, Heart, X, ChevronLeft, ChevronRight } from 'lucide-react';

const starterPosts = [
  { id: 1, name: 'Amara Okafor', handle: '@amara.o', time: '18 min ago', avatar: 'AO', tone: 'coral', text: 'A little reminder to celebrate the small wins. Progress is progress, no matter how tiny. 🌱', likes: 28, comments: 6, liked: false },
  { id: 2, name: 'Daniel Mensah', handle: '@danielm', time: '1 hr ago', avatar: 'DM', tone: 'blue', text: 'Found a quiet spot to work on some ideas today. Sometimes a change of scenery is all you need. ☕', likes: 46, comments: 12, liked: false, photo: 'https://images.unsplash.com/photo-1445116572660-236099ec97a0?w=1000&q=85' },
  { id: 3, name: 'Zara Bello', handle: '@zarabello', time: '3 hrs ago', avatar: 'ZB', tone: 'violet', text: 'What is one skill you started learning this year that you are really enjoying? I need new recommendations! 👀', likes: 19, comments: 21, liked: false }
];
const people = [{name:'Kelechi James',mutual:'8 mutual friends',initials:'KJ'},{name:'Nana Owusu',mutual:'5 mutual friends',initials:'NO'},{name:'Tomi Adeyemi',mutual:'3 mutual friends',initials:'TA'}];
function Avatar({initials,tone='blue',size='',src}) { return <div className={`avatar ${tone} ${size}`}>{src?<img src={src} alt="Profile"/>:initials}</div>; }

export default function App() {
  const [posts,setPosts] = useState(starterPosts);
  const [draft,setDraft] = useState('');
  const [active,setActive] = useState('Home');
  const [query,setQuery] = useState('');
  const [commenting,setCommenting] = useState(null);
  const [commentText,setCommentText] = useState('');
  const [notice,setNotice] = useState('');
  const [currentUser,setCurrentUser] = useState(null);
  const [avatarUrl,setAvatarUrl] = useState('');
  const [profiles,setProfiles] = useState([]);
  const [viewingProfile,setViewingProfile] = useState(null);
  const [profilesLoading,setProfilesLoading] = useState(false);
  const [uploadingAvatar,setUploadingAvatar] = useState(false);
  const [storyItems,setStoryItems] = useState([]);
  const [selectedStoryIndex,setSelectedStoryIndex] = useState(null);
  const [uploadingStory,setUploadingStory] = useState(false);
  const storyInput = useRef(null);
  const avatarInput = useRef(null);
  useEffect(() => {
    let active = true;
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active || !user) return;
      setCurrentUser(user);
      const { data } = await supabase.from('profiles').select('avatar_url').eq('id', user.id).maybeSingle();
      if (active && data?.avatar_url) setAvatarUrl(data.avatar_url);
      if (active) await loadStories();
    }
    loadProfile();
    return () => { active = false; };
  }, []);
  async function loadStories() {
    const { data, error } = await supabase.from('stories')
      .select('id,user_id,media_url,media_type,caption,created_at,expires_at')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: true });
    if (error) { notify(error.message || 'Could not load stories.'); return; }
    const ids = [...new Set((data || []).map(item => item.user_id))];
    let peopleById = {};
    if (ids.length) {
      const { data: peopleData } = await supabase.from('profiles')
        .select('id,full_name,username,avatar_url').in('id', ids);
      peopleById = Object.fromEntries((peopleData || []).map(person => [person.id, person]));
    }
    setStoryItems((data || []).map(item => ({ ...item, owner: peopleById[item.user_id] || {} })));
  }
  async function uploadStory(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!currentUser) { notify('Please sign in to post a story.'); return; }
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) { notify('Choose a photo or video.'); return; }
    if (file.size > 25 * 1024 * 1024) { notify('Please choose a file smaller than 25 MB.'); return; }
    setUploadingStory(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || (isVideo ? 'mp4' : 'jpg');
      const path = `${currentUser.id}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('stories').upload(path, file, { upsert: false, contentType: file.type });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from('stories').getPublicUrl(path);
      const { error: insertError } = await supabase.from('stories').insert({
        user_id: currentUser.id, media_url: urlData.publicUrl, media_type: isVideo ? 'video' : 'image'
      });
      if (insertError) throw insertError;
      await loadStories();
      notify('Your story is live for 24 hours!');
    } catch (error) {
      notify(error.message || 'Could not post your story.');
    } finally {
      setUploadingStory(false);
      event.target.value = '';
    }
  }
  async function openStoryGroup(userId) {
    const index = storyItems.findIndex(item => item.user_id === userId);
    if (index < 0) return;
    setSelectedStoryIndex(index);
    const item = storyItems[index];
    if (item.user_id !== currentUser?.id) {
      const { error } = await supabase.from('story_views')
        .upsert({ story_id: item.id, viewer_id: currentUser.id }, { onConflict: 'story_id,viewer_id' });
      if (error) console.warn('Story view was not recorded:', error.message);
    }
  }
  async function removeStory(item) {
    if (item.user_id !== currentUser?.id) return;
    const path = item.media_url.split('/stories/')[1];
    if (path) {
      const { error: storageError } = await supabase.storage.from('stories').remove([decodeURIComponent(path)]);
      if (storageError) { notify(storageError.message); return; }
    }
    const { error } = await supabase.from('stories').delete().eq('id', item.id).eq('user_id', currentUser.id);
    if (error) { notify(error.message); return; }
    setStoryItems(items => items.filter(story => story.id !== item.id));
    setSelectedStoryIndex(null);
    notify('Story deleted.');
  }
  async function moveStory(direction) {
    const next = selectedStoryIndex + direction;
    if (next < 0 || next >= storyItems.length) { setSelectedStoryIndex(null); return; }
    setSelectedStoryIndex(next);
    const item = storyItems[next];
    if (item.user_id !== currentUser?.id) {
      await supabase.from('story_views').upsert({ story_id: item.id, viewer_id: currentUser.id }, { onConflict: 'story_id,viewer_id' });
    }
  }
  async function uploadAvatar(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { notify('Please choose an image file.'); return; }
    if (file.size > 5 * 1024 * 1024) { notify('Choose an image smaller than 5 MB.'); return; }
    if (!currentUser) { notify('Please sign in again before uploading.'); return; }
    setUploadingAvatar(true);
    try {
      const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${currentUser.id}/${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      const publicUrl = data.publicUrl;
      const { error: profileError } = await supabase.from('profiles').upsert({ id: currentUser.id, avatar_url: publicUrl });
      if (profileError) throw profileError;
      setAvatarUrl(publicUrl);
      notify('Profile picture updated!');
    } catch (error) {
      notify(error.message || 'Could not upload profile picture.');
    } finally {
      setUploadingAvatar(false);
      event.target.value = '';
    }
  }
  const filtered = useMemo(()=>posts.filter(p=>(p.text+' '+p.name).toLowerCase().includes(query.toLowerCase())),[posts,query]);
  async function loadProfiles() {
    setProfilesLoading(true);
    const { data, error } = await supabase.from('profiles').select('id, username, full_name, avatar_url, bio').order('full_name', { ascending: true }).limit(100);
    if (error) notify(error.message || 'Could not load member profiles.');
    else setProfiles((data || []).filter(profile => profile.id !== currentUser?.id));
    setProfilesLoading(false);
  }
  async function openProfile(userId) {
    if (!userId) return;
    const { data, error } = await supabase.from('profiles').select('id, username, full_name, avatar_url, bio').eq('id', userId).maybeSingle();
    if (error) { notify(error.message || 'Could not open this profile.'); return; }
    if (!data) { notify('This profile is not available yet.'); return; }
    setViewingProfile(data);
    setActive('Profile');
  }
  function openOwnProfile() {
    if (!currentUser) { notify('Please sign in to view your profile.'); return; }
    openProfile(currentUser.id);
  }
  function notify(message) { setNotice(message); window.setTimeout(()=>setNotice(''),2600); }
  function publish() { if(!draft.trim()) return; setPosts([{id:Date.now(),name:'You',handle:'@you',time:'Just now',avatar:'YO',tone:'blue',text:draft.trim(),likes:0,comments:0,liked:false},...posts]); setDraft(''); notify('Your post is now on the feed.'); }
  function like(id) { setPosts(old=>old.map(p=>p.id===id?{...p,liked:!p.liked,likes:p.likes+(p.liked?-1:1)}:p)); }
  function addComment(id) { if(!commentText.trim()) return; setPosts(old=>old.map(p=>p.id===id?{...p,comments:p.comments+1}:p)); setCommentText(''); setCommenting(null); notify('Comment added.'); }
  const nav=[{label:'Home',icon:Home},{label:'Profile',icon:Users},{label:'Friends',icon:Users},{label:'Messages',icon:MessageCircle},{label:'Notifications',icon:Bell},{label:'Saved',icon:Bookmark}];
  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark">c</span>connectly</a>
      <label className="searchbox"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search Connectly"/></label>
      <div className="top-actions"><button className="icon-button mobile-menu" onClick={()=>notify('Navigation is below on smaller screens')} aria-label="Menu">☰</button><button className="icon-button" onClick={()=>{setActive('Notifications');notify('You are all caught up!')}} aria-label="Notifications"><Bell/><i/></button><button className="profile-open-button" onClick={openOwnProfile} aria-label="Open your profile"><Avatar initials="YO" size="small" src={avatarUrl}/><span className="profile-name">Profile</span></button></div>
    </header>
    <input ref={avatarInput} type="file" accept="image/*" hidden onChange={uploadAvatar}/>
    <div className="layout">
      <aside className="left-sidebar">
        <div className="profile-card"><Avatar initials="YO" size="large" src={avatarUrl}/><div><strong>{currentUser?.user_metadata?.full_name || 'Your profile'}</strong><span>{currentUser?.email || '@you'}</span></div><button className="tiny-more" onClick={()=>avatarInput.current?.click()} disabled={uploadingAvatar} title="Change profile picture">{uploadingAvatar?'…':<MoreHorizontal size={18}/>}</button></div>
        <nav className="side-nav">{nav.map(({label,icon:Icon})=><button key={label} className={active===label?'selected':''} onClick={()=>{setActive(label);if(label==='Friends')loadProfiles();if(label==='Profile')openOwnProfile();}}><Icon size={20}/><span>{label}</span>{label==='Notifications'&&<b className="nav-count">3</b>}</button>)}</nav>
        <div className="sidebar-divider"/><p className="side-caption">YOUR SHORTCUTS</p>
        <button className="side-link" onClick={()=>setActive('Explore')}><Compass size={19}/> Explore communities</button>
        <button className="side-link" onClick={()=>setActive('Settings')}><Settings size={19}/> Settings</button>
        <div className="sidebar-bottom">Made for meaningful connections.<br/><b>© 2026 Connectly</b></div>
      </aside>
      <main className="feed-column">
        <div className="welcome-row"><div><p className="eyebrow">YOUR COMMUNITY, YOUR SPACE</p><h1>{active==='Home'?'Your feed':active}</h1><p className="muted">See what your people are sharing today.</p></div><button className="primary-button" onClick={()=>document.getElementById('composer')?.focus()}><Plus size={18}/> Create post</button></div>
        {active==='Home'?<>
          <section className="stories card"><div className="section-heading"><h2>Stories</h2><button onClick={loadStories}>Refresh</button></div><div className="story-list"><button className="story" onClick={()=>storyInput.current?.click()} disabled={uploadingStory}><div className="story-ring add"><Plus size={22}/></div><span>{uploadingStory?'Uploading…':'Your story'}</span></button>{[...new Map(storyItems.map(item=>[item.user_id,item])).values()].filter(item=>item.user_id!==currentUser?.id).map(item=><button className="story" key={item.user_id} onClick={()=>openStoryGroup(item.user_id)}><div className="story-ring"><Avatar initials={(item.owner.full_name||item.owner.username||'U').slice(0,2).toUpperCase()} src={item.owner.avatar_url}/></div><span>{item.owner.full_name||item.owner.username||'Member'}</span></button>)}{storyItems.some(item=>item.user_id===currentUser?.id)&&<button className="story" onClick={()=>openStoryGroup(currentUser.id)}><div className="story-ring"><Avatar initials="YO" src={avatarUrl}/></div><span>My stories</span></button>}</div><input ref={storyInput} type="file" accept="image/*,video/*" hidden onChange={uploadStory}/></section>
          <section className="composer card"><div className="compose-top"><Avatar initials="YO" src={avatarUrl}/><textarea id="composer" value={draft} onChange={e=>setDraft(e.target.value)} placeholder="What's on your mind? Share something with your community..." rows="2"/></div><div className="compose-bottom"><div className="compose-tools"><button onClick={()=>notify('Photo uploads will be enabled when storage is connected.')}><ImageIcon size={18}/> Photo</button><button onClick={()=>notify('More post options coming soon.')}><Smile size={18}/> Feeling</button></div><button className="primary-button post-button" disabled={!draft.trim()} onClick={publish}>Post <Send size={15}/></button></div></section>
          <div className="feed-label"><h2>Latest updates</h2><button onClick={()=>notify('Showing newest posts first')}><Globe2 size={15}/> Public feed</button></div>
          {filtered.length?filtered.map(post=><article className="post card" key={post.id}><div className="post-head"><Avatar initials={post.avatar} tone={post.tone}/><div className="post-author"><strong>{post.name}</strong><span>{post.handle} · {post.time} · <Globe2 size={12}/></span></div><button className="icon-button muted-icon" onClick={()=>notify('Post options coming soon')}><MoreHorizontal/></button></div><p className="post-text">{post.text}</p>{post.photo&&<img className="post-photo" src={post.photo} alt="Cafe workspace"/>}<div className="post-stats"><span><span className="like-dot"><Heart size={11} fill="currentColor"/></span> {post.likes} likes</span><span>{post.comments} comments</span></div><div className="post-actions"><button className={post.liked?'is-liked':''} onClick={()=>like(post.id)}><ThumbsUp size={18}/><span>{post.liked?'Liked':'Like'}</span></button><button onClick={()=>setCommenting(commenting===post.id?null:post.id)}><MessageSquare size={18}/><span>Comment</span></button><button onClick={()=>notify('Sharing will be available soon.')}><Share2 size={18}/><span>Share</span></button></div>{commenting===post.id&&<div className="comment-box"><Avatar initials="YO" size="small"/><input value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder="Write a thoughtful comment..." onKeyDown={e=>e.key==='Enter'&&addComment(post.id)}/><button onClick={()=>addComment(post.id)} disabled={!commentText.trim()}><Send size={16}/></button></div>}</article>):<div className="empty-state card"><Search size={28}/><strong>No posts found</strong><span>Try a different search.</span></div>}
        </>:active==='Friends'?<section className="card directory-card"><div className="section-heading"><h2>Discover people</h2><button onClick={loadProfiles}>Refresh</button></div><p className="muted">Open a member's profile to learn more about them.</p>{profilesLoading?<p>Loading members…</p>:profiles.length?profiles.map(profile=><button className="directory-person" key={profile.id} onClick={()=>openProfile(profile.id)}><Avatar initials={(profile.full_name||profile.username||'U').slice(0,2).toUpperCase()} src={profile.avatar_url}/><span><strong>{profile.full_name||profile.username||'Connectly member'}</strong><small>@{profile.username||'member'}</small></span><span className="directory-view">View profile</span></button>):<p className="muted">No other member profiles are available yet.</p>}</section>:active==='Profile'&&viewingProfile?<section className="card public-profile"><div className="profile-cover"></div><Avatar initials={(viewingProfile.full_name||viewingProfile.username||'U').slice(0,2).toUpperCase()} size="large" src={viewingProfile.avatar_url}/><h2>{viewingProfile.full_name||viewingProfile.username||'Connectly member'}</h2><p className="muted">@{viewingProfile.username||'member'}</p><p>{viewingProfile.bio||'This member has not added a bio yet.'}</p>{currentUser&&viewingProfile.id===currentUser.id&&<button className="primary-button" disabled={uploadingAvatar} onClick={()=>avatarInput.current?.click()}>{uploadingAvatar?'Uploading…':'Change profile picture'}</button>}<button className="primary-button" onClick={()=>setActive('Friends')}>Back to people</button></section>:<section className="placeholder card"><div className="placeholder-icon"><Users size={28}/></div><h2>{active} is on the way</h2><p>We're building this part of Connectly. Your community experience will keep growing.</p><button className="primary-button" onClick={()=>setActive('Home')}>Back to feed</button></section>}
      </main>
      <aside className="right-sidebar"><section className="right-card"><div className="section-heading"><h2>People you may know</h2><button onClick={()=>setActive('Friends')}>See all</button></div>{people.map(p=><div className="person" key={p.name}><Avatar initials={p.initials} tone="violet"/><div className="person-info"><strong>{p.name}</strong><span>{p.mutual}</span></div><button className="add-person" onClick={()=>notify('Friend request sent to '+p.name)} aria-label={'Add '+p.name}><Plus size={18}/></button></div>)}</section><section className="right-card trend-card"><div className="section-heading"><h2>Community pulse</h2><span className="live-dot">LIVE</span></div><div className="trend"><span>01 · COMMUNITY</span><strong>#GoodVibesOnly</strong><small>Conversations are growing</small></div><div className="trend"><span>02 · DISCUSSION</span><strong>What inspires you?</strong><small>Join the conversation</small></div></section><div className="right-footer">Privacy · Terms · Community Guidelines · Help</div></aside>
    </div>{selectedStoryIndex !== null && storyItems[selectedStoryIndex] && (() => {
      const item = storyItems[selectedStoryIndex];
      const ownerName = item.owner.full_name || item.owner.username || 'Connectly member';
      return <div className="story-viewer" role="dialog" aria-modal="true" aria-label="Story viewer">
        <div className="story-viewer-card">
          <div className="story-viewer-top"><div className="story-viewer-owner"><Avatar initials={ownerName.slice(0,2).toUpperCase()} src={item.owner.avatar_url}/><div><strong>{ownerName}</strong><small>{new Date(item.created_at).toLocaleString()}</small></div></div><div className="story-viewer-tools">{item.user_id===currentUser?.id&&<button onClick={()=>removeStory(item)}>Delete</button>}<button aria-label="Close story" onClick={()=>setSelectedStoryIndex(null)}><X/></button></div></div>
          <div className="story-viewer-media">{item.media_type==='video'?<video src={item.media_url} controls autoPlay playsInline/>:<img src={item.media_url} alt={item.caption||'Story'}/>}</div>
          {item.caption&&<p className="story-caption">{item.caption}</p>}
          <button className="story-nav story-prev" aria-label="Previous story" onClick={()=>moveStory(-1)}><ChevronLeft/></button>
          <button className="story-nav story-next" aria-label="Next story" onClick={()=>moveStory(1)}><ChevronRight/></button>
        </div>
      </div>;
    })()}{notice&&<div className="toast"><span>✓</span>{notice}</div>}
  </div>;
}
