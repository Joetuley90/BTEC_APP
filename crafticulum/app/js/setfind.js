/* 3.27: every setting, findable from Quick find (Ctrl K, or the search in the menu).
   Each line: what it's called, where it lives, the link, and other words people might type for it.
   ?j= on a link is the start of the section's or setting's name; jump.js goes to it and flashes it.
   Keys avoid the words an institution can change (learner, teacher), so they work whatever it calls them. */
const YOU = [
  ["Your name, title and pronouns", "Settings · You", "#settings/you", "profile job title site campus first last name"],
  ["What you teach", "Settings · What you teach", "#settings/profile", "subjects levels courses experience"],
  ["Text size", "Settings · How it looks", "#settings/look?j=text-size", "bigger larger font zoom small"],
  ["Easier reading font", "Settings · How it looks", "#settings/look?j=easier-reading", "dyslexia low vision atkinson hyperlegible accessibility"],
  ["Less movement", "Settings · How it looks", "#settings/look?j=less-movement", "animation motion sliding calm accessibility"],
  ["Install as an app", "Settings · How it looks", "#settings/look?j=install", "home screen phone dock desktop"],
  ["Lesson length and kind of lesson", "Settings · Teaching", "#settings/teaching?j=lesson-length", "default hours practical workshop minutes"],
  ["Learner needs for each group", "Settings · Teaching", "#settings/teaching?j=needs", "eal send support dyslexia adaptations pupil student needs"],
  ["What each group studies", "Settings · Teaching", "#settings/teaching?j=what-each-group", "course subject group class"],
  ["Term dates and holidays", "Settings · Teaching", "#settings/teaching?j=term-dates", "half term christmas easter first day year calendar"],
  ["Notifications", "Settings · Notifications", "#settings/tell", "alerts reminders push this device hand-in approve"],
  ["How you sign in", "Settings · Signing in", "#settings/security?j=how-you-sign-in", "password google microsoft login"],
  ["Sign out everywhere", "Settings · Signing in", "#settings/security?j=sign-out", "log out devices security"]];
const INST = [
  ["Institution name, logo and brand colour", "Institution settings · Profile", "#manage/general?j=the-institution", "school college contact email colour branding"],
  ["Departments", "Institution settings · Profile", "#manage/general?j=departments", "add rename department faculty"],
  ["Who can use each part of Crafticulum", "Institution settings · Profile", "#manage/general?j=parts-of", "switch off turn off tools crafti library markbook registers timetable permissions access roles"],
  ["How each subject is graded", "Subjects", "#subjects", "grading grades scale 9 to 1 a level gcse pass merit distinction functional skills expected standard working at"],
  ["Second Marker settings", "Institution settings · Profile", "#manage/general?j=second-marker", "marking hide names folder feedback internal verification iv guidance email domain model careful pdf"],
  ["Lesson plan form and PowerPoint template", "Institution settings · Documents", "#manage/docs", "documents template word master slides download"],
  ["Requests to join", "Institution settings · Joining and rules", "#manage/inst?j=asked-to-join", "join link invite approve staff waiting"],
  ["Anonymous names", "Institution settings · Joining and rules", "#manage/inst?j=anonymous", "hide names learner pupil student privacy initials"],
  ["House rules for Crafticulum AI", "Institution settings · Joining and rules", "#manage/inst?j=house-rules", "ai rules policy tone spelling never always"],
  ["Assignment dates", "Institution settings · Joining and rules", "#manage/inst?j=assignment-dates", "hand-in hand-out deadlines briefs resubmission"],
  ["Your institution's data", "Institution settings · Joining and rules", "#manage/inst?j=your-institution-s-data", "export download leave delete"],
  ["Google Classroom and Microsoft Teams", "Institution settings · Integrations", "#manage/integrations", "classroom teams links lms moodle"],
  ["Discord", "Institution settings · Integrations", "#manage/integrations?j=discord", "channel webhook announcements"],
  ["Usage and cost", "Institution settings · Usage", "#manage/usage", "ai spend requests how much tokens"],
  ["Activity", "Institution settings · Usage", "#manage/usage?j=activity", "log who did what audit history"],
  ["Backup", "Institution settings · Data", "#manage/data?j=backup", "download restore copy save"],
  ["Automatic backups", "Institution settings · Data", "#manage/data?j=automatic", "daily schedule keep"],
  ["How long details are kept", "Institution settings · Data", "#manage/data?j=student-data", "retention gdpr delete learner pupil student data privacy"],
  ["Import a unit from a colleague", "Institution settings · Data", "#manage/data?j=import-a-unit", "unit file share copy"]];
const SITE = [
  ["Updates", "Admin", "#admin?j=updates", "version release update automatically go back newest"],
  ["Site keys", "Admin", "#admin?j=site-keys", "api key crafticulum ai google microsoft stripe email smtp backups read aloud voice secret"],
  ["Signing in for the whole site", "Admin", "#admin?j=signing-in", "google domains sso single sign-on"],
  ["Parts of Crafticulum for the whole site", "Admin", "#admin?j=parts-of", "switch off turn off every institution"],
  ["Reports and feedback", "Admin", "#admin?j=reports-and", "problems thumbs bugs"],
  ["Every institution", "Admin · Institutions and site", "#admin/site", "colleges schools accounts users inbox errors status invoices"]];
export function index({lead, sup} = {}){ return [...YOU, ...(lead ? INST : []), ...(sup ? SITE : [])]; }
