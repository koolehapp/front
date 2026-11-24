import { useCallback, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { backendApi } from '../../services/backendApi';
import { useRemote } from '../../hooks/useRemote';
import { errorMessage } from '../../utils/errors';
import DecksPage from '../DecksPage/DecksPage';
import AssignmentsPage from '../AssignmentsPage/AssignmentsPage';
import InviteLinks from '../../components/InviteLinks/InviteLinks';
import Button from '../../components/Button/Button';
import Loader from '../../components/Loader/Loader';
import SubjectsPanel from '../../components/Classroom/SubjectsPanel';
import SchedulePanel from '../../components/Classroom/SchedulePanel';
import styles from '../../components/Classroom/Classroom.module.css';
export default function ClassPage() {
  const { id } = useParams();
  return <ClassDetails key={id} id={id} />;
}
function ClassDetails({ id }) {
  const [params] = useSearchParams();
  const section = ['subjects', 'schedule', 'assignments'].includes(params.get('section')) ? params.get('section') : 'content';
  const [revision, setRevision] = useState(0);
  const [accessLost, setAccessLost] = useState(false);
  const load = useCallback(() => { void revision; return backendApi.groups.retrieve(id); }, [id, revision]);
  const { data: group, loading, error, refresh } = useRemote(load);
  const onAccessLost = useCallback(() => setAccessLost(true), []);
  if (accessLost) return <div role="alert"><p>دسترسی شما تغییر کرده است. عضویت و نقش کلاس را دوباره بررسی کنید.</p><Button onClick={() => { setRevision((value) => value + 1); setAccessLost(false); }}>بررسی دوبارهٔ دسترسی</Button></div>;
  if (loading || (!group && !error)) return <Loader />;
  if (error) return <div role="alert">{errorMessage(error)}<Button onClick={refresh}>تلاش دوباره</Button></div>;
  return <div className={styles.panel} dir="rtl"><h2>{group.name}</h2><p className="plain-text">{group.description}</p>
    {group.is_member ? <>
      <nav className={styles.tabs} aria-label="بخش‌های کلاس">
        {[['content', 'محتوای کلاس'], ['subjects', 'درس‌ها'], ['schedule', 'برنامهٔ کلاس'], ['assignments', 'کارهای کلاس']].map(([value, label]) =>
          <Link key={value} to={`?section=${value}`} aria-current={section === value ? 'page' : undefined}>{label}</Link>)}
      </nav>
      {section === 'assignments' ? <AssignmentsPage fixedGroup={group} onAccessLost={onAccessLost} /> : section === 'subjects' ? <SubjectsPanel group={group} onAccessLost={onAccessLost} /> : section === 'schedule' ? <SchedulePanel group={group} onAccessLost={onAccessLost} /> : <><DecksPage fixedGroup={group} /><InviteLinks group={group} /></>}
    </> : <p>برای دسترسی به محتوای کلاس ابتدا عضو شوید.</p>}
  </div>;
}
