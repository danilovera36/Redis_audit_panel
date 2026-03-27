import React from 'react';

type Props = {
    onClose: () => void;
};

const KeyFormatsHelp: React.FC<Props> = ({ onClose }) => {
    return (
        <div className="modal-overlay">
            <div className="modal-content" style={{ maxWidth: '800px', maxHeight: '80vh', overflowY: 'auto' }}>
                <div className="modal-header">
                    <h3>📖 Key Formats (Support)</h3>
                    <button className="btn-close" onClick={onClose}>&times;</button>
                </div>
                <div className="modal-body">
                    <p>General structure: <code>account-cache:{'{COUNTRY}'}:{'{...}'}</code></p>

                    <table className="table" style={{ marginTop: '1rem', fontSize: '0.9rem' }}>
                        <thead>
                            <tr>
                                <th>Country</th>
                                <th>Key Structure</th>
                                <th>Search Example</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>🇧🇷 BR</td>
                                <td><code>...:Branch:Account:CPF:Type:</code></td>
                                <td><code>account-cache:BR:*:1709:*</code> (Search by account 1709)</td>
                            </tr>
                            <tr>
                                <td>🇦🇷 AR</td>
                                <td><code>...::CBU::::</code></td>
                                <td><code>account-cache:AR:*007013...*</code></td>
                            </tr>
                            <tr>
                                <td>🇨🇴 CO</td>
                                <td><code>...:Bank:Account::ID:Type:</code></td>
                                <td><code>account-cache:CO:*:46700...:*</code></td>
                            </tr>
                            <tr>
                                <td>🇲🇽 MX</td>
                                <td><code>...:Bank:Account/CLABE:...</code></td>
                                <td><code>account-cache:MX:*:012180...:*</code></td>
                            </tr>
                            <tr>
                                <td>🇵🇪 PE</td>
                                <td><code>...:Bank:Account::::</code></td>
                                <td><code>account-cache:PE:*:19136...*</code></td>
                            </tr>
                        </tbody>
                    </table>

                    <div style={{ marginTop: '1rem', padding: '1rem', background: '#f3f4f6', borderRadius: '6px' }}>
                        <strong>Tip:</strong> Use the <code>*</code> character as a wildcard if you don't have all the data.
                    </div>
                </div>
                <div className="modal-footer">
                    <button className="btn btn-primary" onClick={onClose}>Got it</button>
                </div>
            </div>
        </div>
    );
};

export default KeyFormatsHelp;
