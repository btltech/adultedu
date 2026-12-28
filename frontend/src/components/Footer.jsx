import { Link } from 'react-router-dom'
import { OPERATOR } from '../lib/operator'

export default function Footer() {
    const currentYear = new Date().getFullYear()

    return (
        <footer className="bg-dark-900/50 border-t border-dark-800/50">
            <div className="container-app py-14">
                <div className="grid grid-cols-1 md:grid-cols-5 gap-10 mb-10">
                    <div className="md:col-span-2">
                        <Link to="/" className="flex items-center gap-2 mb-4">
                            <img
                                src="/logo.svg"
                                alt="AdultEdu"
                                className="h-12 w-auto"
                            />
                        </Link>
                        <p className="text-dark-400 text-sm max-w-sm leading-relaxed">
                            Free lessons, practice and timed mock exams for adults learning in the UK.
                        </p>
                    </div>

                    <div>
                        <h4 className="font-semibold text-dark-200 text-sm mb-4">Learn</h4>
                        <ul className="space-y-1">
                            <li><Link to="/tracks#pathway-finder" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">All courses</Link></li>
                            <li><Link to="/mock-exams" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Timed Mock Exams</Link></li>
                            <li><Link to="/life-in-the-uk-test" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Free Life in the UK Test</Link></li>
                            <li><Link to="/track/essential-digital-skills" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Digital Skills</Link></li>
                            <li><Link to="/digital-skills" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Digital Skills Checklist</Link></li>
                            <li><Link to="/track/gcse-maths" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">GCSE Maths</Link></li>
                            <li><Link to="/track/python-foundations" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Python</Link></li>
                        </ul>
                    </div>

                    <div>
                        <h4 className="font-semibold text-dark-200 text-sm mb-4">Browse</h4>
                        <ul className="space-y-1">
                            <li><Link to="/tracks?category=qual_prep#pathway-finder" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Qualification Prep</Link></li>
                            <li><Link to="/tracks?category=workplace#pathway-finder" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Workplace Skills</Link></li>
                            <li><Link to="/tracks?category=tech#pathway-finder" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Tech</Link></li>
                        </ul>
                    </div>

                    <div>
                        <h4 className="font-semibold text-dark-200 text-sm mb-4">Company</h4>
                        <ul className="space-y-1">
                            <li><Link to="/about" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">About</Link></li>
                            <li><Link to="/contact" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Contact</Link></li>
                            <li><Link to="/privacy-policy" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Privacy Policy</Link></li>
                            <li><Link to="/terms" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Terms of Use</Link></li>
                            <li><Link to="/accessibility" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Accessibility</Link></li>
                            <li><Link to="/cookies" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Cookies</Link></li>
                        </ul>
                    </div>
                </div>

                <div className="pt-8 border-t border-dark-800/50 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <p className="text-dark-500 text-xs">
                        © {currentYear} AdultEdu. Run by {OPERATOR.name}, company number {OPERATOR.number}.
                    </p>
                    <p className="text-dark-500 text-xs text-center sm:text-right max-w-lg">
                        Independent platform aligned to UK frameworks. Not affiliated with exam boards.
                    </p>
                </div>
            </div>
        </footer>
    )
}
