import { Link } from 'react-router-dom'
import Logo from './Logo'
import { OPERATOR } from '../lib/operator'

export default function Footer() {
    const currentYear = new Date().getFullYear()

    return (
        <footer className="bg-dark-900/50 border-t border-dark-800/50">
            <div className="container-app py-8 md:py-14">
                <div className="mb-6 grid grid-cols-2 gap-x-6 gap-y-7 md:mb-10 md:grid-cols-5 md:gap-10">
                    <div className="col-span-2">
                        <Link to="/" className="mb-3 flex items-center">
                            <Logo className="h-10 w-auto md:h-12" />
                        </Link>
                        <p className="text-dark-400 text-sm max-w-sm leading-relaxed">
                            Free lessons, practice and timed mock exams for adults learning in the UK.
                        </p>
                    </div>

                    <div>
                        <h4 className="font-semibold mb-2 text-sm text-dark-200 md:mb-4">Learn</h4>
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

                    <div className="order-last col-span-2 md:order-none md:col-span-1">
                        <h4 className="font-semibold mb-2 text-sm text-dark-200 md:mb-4">Browse</h4>
                        <ul className="flex flex-wrap gap-x-5 md:block md:space-y-1">
                            <li><Link to="/tracks?category=qual_prep#pathway-finder" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Qualification Prep</Link></li>
                            <li><Link to="/tracks?category=workplace#pathway-finder" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Workplace Skills</Link></li>
                            <li><Link to="/tracks?category=tech#pathway-finder" className="inline-block py-1 text-sm text-dark-300 transition-colors hover:text-dark-100">Tech</Link></li>
                        </ul>
                    </div>

                    <div>
                        <h4 className="font-semibold mb-2 text-sm text-dark-200 md:mb-4">Company</h4>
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

                <div className="pt-5 md:pt-8 border-t border-dark-800/50 flex flex-col sm:flex-row justify-between items-center gap-2 md:gap-4">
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
